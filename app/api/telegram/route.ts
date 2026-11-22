import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://fqsgiqzeaelzvwjattnz.supabase.co';
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
const supabase = createClient(supabaseUrl, supabaseKey);

const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;

type SessionData = {
  step: string;
  origin?: string;
  destination?: string;
  lat?: number;
  lon?: number;
  destLat?: number;
  destLon?: number;
  fare?: number;
  distance?: number;
};

const userSessions = new Map<number, SessionData>();

async function sendTelegramMessage(chatId: number | string, text: string, replyMarkup?: any) {
  if (!TELEGRAM_BOT_TOKEN || !chatId) return;
  try {
    await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text: text,
        parse_mode: 'HTML',
        reply_markup: replyMarkup
      })
    });
  } catch (err) {
    console.error('Erro ao enviar mensagem Telegram:', err);
  }
}

async function editTelegramMessage(chatId: number | string, messageId: number, text: string, replyMarkup?: any) {
  if (!TELEGRAM_BOT_TOKEN || !chatId) return;
  try {
    await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/editMessageText`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        message_id: messageId,
        text: text,
        parse_mode: 'HTML',
        reply_markup: replyMarkup
      })
    });
  } catch (err) {
    console.error('Erro ao editar mensagem Telegram:', err);
  }
}

async function getReverseGeocode(lat: number, lon: number): Promise<string> {
  try {
    const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}&zoom=18&addressdetails=1`, {
      headers: { 'User-Agent': 'XamaCarApp/1.0' }
    });
    const data = await res.json();
    if (data && data.display_name) {
      const parts = data.display_name.split(',');
      if (parts.length >= 2) {
        return `${parts[0].trim()}, ${parts[1].trim()}`;
      }
      return data.display_name;
    }
  } catch (e) {
    console.error('Erro na geocodificação reversa:', e);
  }
  return `Localização (${lat.toFixed(4)}, ${lon.toFixed(4)})`;
}

async function askDestinationPrompt(chatId: number | string) {
  await sendTelegramMessage(
    chatId,
    `🏁 <b>Agora defina o destino:</b>\n` +
    `• Clique no <b>clipe (📎)</b>, selecione <b>Localização</b> e coloque o pino no local de destino desejado;\n` +
    `• Ou utilize a lupa do mapa / sugestões de referência.\n\n` +
    `⚠️ <i>Não utilize a barra de mensagem para digitar endereços.</i>`
  );
}

async function presentFareSummary(chatId: number | string, session: SessionData) {
  let distanceKm = 3.0;
  if (
    typeof session.lat === 'number' &&
    typeof session.lon === 'number' &&
    typeof session.destLat === 'number' &&
    typeof session.destLon === 'number'
  ) {
    try {
      const osrmRes = await fetch(
        `https://router.project-osrm.org/route/v1/driving/${session.lon},${session.lat};${session.destLon},${session.destLat}?overview=false`
      );
      const osrmData = await osrmRes.json();
      if (osrmData.routes && osrmData.routes.length > 0) {
        distanceKm = osrmData.routes[0].distance / 1000;
      }
    } catch (err) {
      console.error('Erro OSRM:', err);
    }
  }

  // Regra oficial de Patos de Minas: max(11.49, (KM + 2.0) * 2.32)
  let calculatedFare = (distanceKm + 2.0) * 2.32;
  if (calculatedFare < 11.49) calculatedFare = 11.49;

  session.fare = Number(calculatedFare.toFixed(2));
  session.distance = Number(distanceKm.toFixed(2));
  session.step = 'CONFIRMATION';
  userSessions.set(Number(chatId), session);

  const confirmationKeyboard = {
    inline_keyboard: [
      [
        { text: '✅ Sim', callback_data: 'confirm_yes' },
        { text: '❌ Não', callback_data: 'confirm_no' }
      ]
    ]
  };

  await sendTelegramMessage(
    chatId,
    `📋 <b>Resumo da Corrida:</b>\n\n` +
    `📍 <b>Origem:</b> ${session.origin}\n` +
    `🏁 <b>Destino:</b> ${session.destination}\n` +
    `📏 <b>Distância:</b> ${session.distance} km\n` +
    `💰 <b>Valor Estimado:</b> R$ ${session.fare.toFixed(2)}\n\n` +
    `Deseja confirmar a solicitação?`,
    confirmationKeyboard
  );
}

export async function POST(req: Request) {
  try {
    const body = await req.json();

    // 1. CLIQUE NOS BOTÕES
    if (body.callback_query) {
      const callbackQuery = body.callback_query;
      const chatId = callbackQuery.message.chat.id;
      const data = callbackQuery.data;
      const messageId = callbackQuery.message.message_id;

      await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/answerCallbackQuery`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ callback_query_id: callbackQuery.id })
      });

      const session = userSessions.get(chatId);

      if (data === 'origin_yes') {
        if (!session || !session.origin || typeof session.lat !== 'number' || typeof session.lon !== 'number') {
          await sendTelegramMessage(chatId, '❌ Sessão expirada. Envie o comando /start para iniciar.');
          userSessions.delete(chatId);
          return NextResponse.json({ success: true });
        }

        session.step = 'WAITING_DESTINATION';
        userSessions.set(chatId, session);

        await editTelegramMessage(chatId, messageId, `✅ <b>Origem confirmada:</b> ${session.origin}`);
        await askDestinationPrompt(chatId);
      } else if (data === 'origin_retry') {
        if (!session) {
          await sendTelegramMessage(chatId, '❌ Sessão expirada. Envie o comando /start para iniciar.');
          return NextResponse.json({ success: true });
        }

        userSessions.set(chatId, { step: 'WAITING_LOCATION' });
        await editTelegramMessage(
          chatId,
          messageId,
          '🔄 <b>Origem descartada.</b>\n\nToque no <b>clipe (📎)</b>, selecione <b>Localização</b> e envie o GPS de origem novamente.'
        );
      } else if (data === 'dest_yes') {
        if (
          !session ||
          !session.origin ||
          !session.destination ||
          typeof session.destLat !== 'number' ||
          typeof session.destLon !== 'number'
        ) {
          await sendTelegramMessage(chatId, '❌ Sessão expirada. Envie o comando /start para iniciar.');
          userSessions.delete(chatId);
          return NextResponse.json({ success: true });
        }

        await editTelegramMessage(chatId, messageId, `✅ <b>Destino confirmado:</b> ${session.destination}`);
        await presentFareSummary(chatId, session);
      } else if (data === 'dest_retry') {
        if (!session || !session.origin) {
          await sendTelegramMessage(chatId, '❌ Sessão expirada. Envie o comando /start para iniciar.');
          return NextResponse.json({ success: true });
        }

        session.step = 'WAITING_DESTINATION';
        delete session.destination;
        delete session.destLat;
        delete session.destLon;
        userSessions.set(chatId, session);

        await editTelegramMessage(
          chatId,
          messageId,
          '🔄 <b>Destino descartado.</b>\n\nEnvie novamente o destino clicando no <b>clipe (📎)</b> e selecionando <b>Localização</b>.'
        );
      } else if (data === 'confirm_yes') {
        if (!session || !session.origin || !session.destination) {
          await sendTelegramMessage(chatId, '❌ Sessão expirada. Envie o comando /start para iniciar.');
          userSessions.delete(chatId);
          return NextResponse.json({ success: true });
        }

        const passengerName = callbackQuery.from.first_name || 'Passageiro';

        const safeFare = typeof session.fare === 'number' && !isNaN(session.fare) ? session.fare : 11.49;
        const safeDistance = typeof session.distance === 'number' && !isNaN(session.distance) ? session.distance : 1.0;
        const safeLat = typeof session.lat === 'number' && !isNaN(session.lat) ? session.lat : null;
        const safeLon = typeof session.lon === 'number' && !isNaN(session.lon) ? session.lon : null;

        const payload = {
          passenger_name: passengerName,
          passenger_phone: String(chatId),
          passenger_chat_id: String(chatId),
          origin_address: String(session.origin),
          destination_address: String(session.destination),
          origin_lat: safeLat,
          origin_lon: safeLon,
          fare_amount: safeFare,
          distance_km: safeDistance,
          status: 'PENDING'
        };

        const { error: tripError } = await supabase
          .from('trips')
          .insert([payload])
          .select();

        if (tripError) {
          console.error('Erro de inserção Supabase:', tripError);
          await sendTelegramMessage(chatId, '❌ Ocorreu um erro ao registrar a sua corrida. Tente novamente.');
        } else {
          await editTelegramMessage(
            chatId,
            messageId,
            `✅ <b>Solicitação feita com sucesso!</b>\n\n` +
            `📍 <b>Origem:</b> ${session.origin}\n` +
            `🏁 <b>Destino:</b> ${session.destination}\n` +
            `📏 <b>Distância:</b> ${safeDistance.toFixed(2)} km\n` +
            `💰 <b>Valor:</b> R$ ${safeFare.toFixed(2)}\n\n` +
            `🔍 <b>Estamos procurando seu motorista...</b> ⏳`
          );
        }

        userSessions.delete(chatId);
      } else if (data === 'confirm_no') {
        await editTelegramMessage(chatId, messageId, '❌ Solicitação cancelada pelo passageiro. Envie /start para reiniciar.');
        userSessions.delete(chatId);
      } else if (data.startsWith('cancel_')) {
        const tripId = data.replace('cancel_', '');
        await supabase.from('trips').update({ status: 'CANCELLED' }).eq('id', tripId);
        await editTelegramMessage(chatId, messageId, '❌ <b>Corrida cancelada com sucesso.</b>');
      } else if (data.startsWith('rate_')) {
        const parts = data.split('_');
        const tripId = parts[1];
        const rating = parts[2];
        await supabase.from('trips').update({ passenger_rating: Number(rating) }).eq('id', tripId);

        await editTelegramMessage(
          chatId,
          messageId,
          `⭐ <b>Obrigado!</b> Sua avaliação de ${rating} estrelas foi registrada.\n\n` +
          `🌟 <b>Precisou deslocar? XamaCar!</b>`
        );
      }

      return NextResponse.json({ success: true });
    }

    // 2. MENSAGENS DE TEXTO OU LOCALIZAÇÃO GPS / DESTINO
    const message = body.message;
    if (!message) return NextResponse.json({ success: true });

    const chatId = message.chat.id;
    const text = message.text ? message.text.trim() : '';
    const location = message.location;
    const venue = message.venue;

    let session = userSessions.get(chatId) || { step: 'IDLE' };

    // COMANDO /start
    if (text === '/start') {
      userSessions.set(chatId, { step: 'WAITING_LOCATION' });

      await sendTelegramMessage(
        chatId,
        '🚖 <b>Bem-vindo ao XamaCar!</b>\n\n' +
        'Para solicitar uma corrida, toque no <b>clipe (📎)</b> no canto da tela, selecione <b>Localização</b> e envie o seu GPS atual.'
      );
      return NextResponse.json({ success: true });
    }

    // ENVIO OU REENVIO DA LOCALIZAÇÃO GPS DE ORIGEM (só avança após confirmação)
    if (location && (session.step === 'WAITING_LOCATION' || session.step === 'CONFIRM_ORIGIN')) {
      const readableOrigin = await getReverseGeocode(location.latitude, location.longitude);
      session = {
        step: 'CONFIRM_ORIGIN',
        lat: location.latitude,
        lon: location.longitude,
        origin: readableOrigin
      };
      userSessions.set(chatId, session);

      const originKeyboard = {
        inline_keyboard: [
          [
            { text: '✅ Sim, é essa origem', callback_data: 'origin_yes' },
            { text: '🔄 Enviar novamente', callback_data: 'origin_retry' }
          ]
        ]
      };

      await sendTelegramMessage(
        chatId,
        `📍 <b>Origem identificada:</b>\n${readableOrigin}\n\nEssa é realmente a localização de <b>origem</b> pretendida?`,
        originKeyboard
      );
      return NextResponse.json({ success: true });
    }

    // SE ESTIVER AGUARDANDO CONFIRMAÇÃO DE ORIGEM E ENVIAR TEXTO
    if (session.step === 'CONFIRM_ORIGIN') {
      const originKeyboard = {
        inline_keyboard: [
          [
            { text: '✅ Sim, é essa origem', callback_data: 'origin_yes' },
            { text: '🔄 Enviar novamente', callback_data: 'origin_retry' }
          ]
        ]
      };
      await sendTelegramMessage(
        chatId,
        `⚠️ Confirme se a origem abaixo está correta ou envie uma nova localização pelo <b>clipe (📎)</b>:\n\n📍 <b>${session.origin || 'Origem'}</b>`,
        originKeyboard
      );
      return NextResponse.json({ success: true });
    }

    // ENVIO OU REENVIO DO DESTINO (só calcula tarifa e avança após confirmação)
    if (session.step === 'WAITING_DESTINATION' || session.step === 'CONFIRM_DESTINATION') {
      let destName = '';
      let destLat: number | null = null;
      let destLon: number | null = null;

      if (location) {
        destName = await getReverseGeocode(location.latitude, location.longitude);
        destLat = location.latitude;
        destLon = location.longitude;
      } else if (venue) {
        destName = venue.title;
        destLat = venue.location.latitude;
        destLon = venue.location.longitude;
      } else if (text) {
        if (session.step === 'CONFIRM_DESTINATION' && session.destination) {
          const destKeyboard = {
            inline_keyboard: [
              [
                { text: '✅ Sim, é esse destino', callback_data: 'dest_yes' },
                { text: '🔄 Enviar novamente', callback_data: 'dest_retry' }
              ]
            ]
          };
          await sendTelegramMessage(
            chatId,
            `⚠️ Confirme se o destino abaixo está correto ou envie outro pino pelo <b>clipe (📎)</b>:\n\n🏁 <b>${session.destination}</b>`,
            destKeyboard
          );
        } else {
          await sendTelegramMessage(
            chatId,
            '⚠️ Por favor, <b>não utilize a barra de mensagem</b>. Envie o destino clicando no clipe (📎) e selecionando <b>Localização (pino no mapa)</b>.'
          );
        }
        return NextResponse.json({ success: true });
      }

      if (!destName || destLat === null || destLon === null) {
        await sendTelegramMessage(chatId, '⚠️ Destino inválido. Envie o local utilizando o pino do mapa pelo clipe (📎).');
        return NextResponse.json({ success: true });
      }

      session.destination = destName;
      session.destLat = destLat;
      session.destLon = destLon;
      session.step = 'CONFIRM_DESTINATION';
      userSessions.set(chatId, session);

      const destKeyboard = {
        inline_keyboard: [
          [
            { text: '✅ Sim, é esse destino', callback_data: 'dest_yes' },
            { text: '🔄 Enviar novamente', callback_data: 'dest_retry' }
          ]
        ]
      };

      await sendTelegramMessage(
        chatId,
        `🏁 <b>Destino identificado:</b>\n${destName}\n\nEsse é realmente o local de <b>destino</b> pretendido?`,
        destKeyboard
      );
      return NextResponse.json({ success: true });
    }

    if (session.step === 'WAITING_LOCATION' || session.step === 'IDLE') {
      await sendTelegramMessage(chatId, '⚠️ Envie o comando /start para iniciar uma nova solicitação de corrida.');
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Erro no webhook:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

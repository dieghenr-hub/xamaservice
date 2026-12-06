import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://fqsgiqzeaelzvwjattnz.supabase.co';
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
const supabase = createClient(supabaseUrl, supabaseKey);

const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;

// Bounding box de Patos de Minas - MG (Oeste, Norte, Leste, Sul)
const PATOS_VIEWBOX = '-46.62,-18.48,-46.42,-18.68';
const PATOS_CENTER = { lat: -18.5794, lon: -46.5184 };

type PlaceCandidate = {
  label: string;
  lat: number;
  lon: number;
};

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
  candidates?: PlaceCandidate[];
  searchTarget?: 'origin' | 'destination';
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

function getDistanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = (lat2 - lat1) * (Math.PI / 180);
  const dLon = (lon2 - lon1) * (Math.PI / 180);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * (Math.PI / 180)) *
      Math.cos(lat2 * (Math.PI / 180)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return R * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

function formatNominatimCandidate(item: any, includeCity = false): PlaceCandidate | null {
  const lat = Number(item.lat);
  const lon = Number(item.lon);
  if (isNaN(lat) || isNaN(lon)) return null;

  const addr = item.address || {};
  const displayParts = String(item.display_name || '').split(',');
  const rawName = String(item.name || '').trim();
  const road = addr.road || addr.pedestrian || addr.footway || '';
  const houseNumber = addr.house_number || '';
  const suburb = addr.suburb || addr.neighbourhood || addr.quarter || '';
  const city = addr.city || addr.town || addr.municipality || '';

  const streetPart = road ? (houseNumber ? `${road}, ${houseNumber}` : road) : '';
  let title = rawName || streetPart || (displayParts[0] || '').trim();
  if (!title) return null;

  const secondaryParts: string[] = [];
  if (streetPart && !title.toLowerCase().includes(streetPart.toLowerCase())) {
    secondaryParts.push(streetPart);
  }
  if (suburb && !title.toLowerCase().includes(suburb.toLowerCase())) {
    secondaryParts.push(suburb);
  }
  if (includeCity && city && !city.toLowerCase().includes('patos de minas')) {
    secondaryParts.push(city);
  }

  const label = secondaryParts.length > 0 ? `${title} — ${secondaryParts.join(', ')}` : title;
  return { label, lat, lon };
}

async function searchPlacesFocused(
  rawQuery: string,
  refLat?: number,
  refLon?: number
): Promise<PlaceCandidate[]> {
  const cleanQuery = rawQuery.trim();
  if (!cleanQuery) return [];

  const anchorLat = typeof refLat === 'number' ? refLat : PATOS_CENTER.lat;
  const anchorLon = typeof refLon === 'number' ? refLon : PATOS_CENTER.lon;

  const queriesToTry = [
    `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&limit=12&countrycodes=br&bounded=1&viewbox=${encodeURIComponent(PATOS_VIEWBOX)}&q=${encodeURIComponent(cleanQuery)}`,
    `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&limit=12&countrycodes=br&bounded=1&viewbox=${encodeURIComponent(PATOS_VIEWBOX)}&q=${encodeURIComponent(`${cleanQuery}, Patos de Minas`)}`
  ];

  const collected: PlaceCandidate[] = [];
  const seenLabels = new Set<string>();

  for (const url of queriesToTry) {
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': 'XamaCarApp/1.0' }
      });
      const data = await res.json();
      if (Array.isArray(data)) {
        for (const item of data) {
          const parsed = formatNominatimCandidate(item, false);
          if (!parsed) continue;
          const key = parsed.label.toLowerCase();
          if (!seenLabels.has(key)) {
            seenLabels.add(key);
            collected.push(parsed);
          }
        }
      }
    } catch (err) {
      console.error('Erro na busca local Patos de Minas:', err);
    }
    if (collected.length >= 6) break;
  }

  // Só busca fora de Patos de Minas se NÃO encontrou nada dentro da cidade
  if (collected.length === 0) {
    try {
      const fallbackUrl = `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&limit=6&countrycodes=br&q=${encodeURIComponent(cleanQuery)}`;
      const res = await fetch(fallbackUrl, {
        headers: { 'User-Agent': 'XamaCarApp/1.0' }
      });
      const data = await res.json();
      if (Array.isArray(data)) {
        for (const item of data) {
          const parsed = formatNominatimCandidate(item, true);
          if (!parsed) continue;
          const key = parsed.label.toLowerCase();
          if (!seenLabels.has(key)) {
            seenLabels.add(key);
            collected.push(parsed);
          }
        }
      }
    } catch (err) {
      console.error('Erro na busca externa fallback:', err);
    }
  }

  // Ordena do mais próximo para o mais distante do ponto de referência
  collected.sort(
    (a, b) =>
      getDistanceKm(anchorLat, anchorLon, a.lat, a.lon) -
      getDistanceKm(anchorLat, anchorLon, b.lat, b.lon)
  );

  return collected.slice(0, 6);
}

async function getReverseGeocode(lat: number, lon: number): Promise<string> {
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}&zoom=18&addressdetails=1&namedetails=1`,
      {
        headers: { 'User-Agent': 'XamaCarApp/1.0' }
      }
    );
    const data = await res.json();
    const addr = data?.address || {};
    const road = addr.road || addr.pedestrian || addr.footway || '';
    const houseNumber = addr.house_number || '';
    const suburb = addr.suburb || addr.neighbourhood || addr.quarter || '';
    const streetWithNumber = road ? (houseNumber ? `${road}, ${houseNumber}` : road) : '';

    const directPoi =
      addr.amenity ||
      addr.shop ||
      addr.tourism ||
      addr.leisure ||
      addr.healthcare ||
      addr.building ||
      addr.office ||
      '';

    if (directPoi && String(directPoi).trim()) {
      const poiClean = String(directPoi).trim();
      const detail = streetWithNumber || suburb;
      return detail && !poiClean.toLowerCase().includes(String(detail).toLowerCase())
        ? `${poiClean} — ${detail}`
        : poiClean;
    }

    if (streetWithNumber) {
      return suburb ? `${streetWithNumber}, ${suburb}` : streetWithNumber;
    }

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

function formatVenueLocation(venue: any): { name: string; lat: number | null; lon: number | null } {
  const title = (venue?.title || '').trim();
  const address = (venue?.address || '').trim();
  const lat = typeof venue?.location?.latitude === 'number' ? venue.location.latitude : null;
  const lon = typeof venue?.location?.longitude === 'number' ? venue.location.longitude : null;

  let formatted = title;
  if (title && address && !title.toLowerCase().includes(address.toLowerCase())) {
    formatted = `${title} — ${address}`;
  } else if (!formatted && address) {
    formatted = address;
  }

  return { name: formatted, lat, lon };
}

async function askDestinationPrompt(chatId: number | string) {
  await sendTelegramMessage(
    chatId,
    `🏁 <b>Agora defina o destino:</b>\n` +
    `• <b>Digite o nome do local ou estabelecimento</b> (ex: <i>Supermercado</i>, <i>Hospital Regional</i>, <i>Rua Major Gote</i>) para ver as opções em Patos de Minas;\n` +
    `• Ou toque no <b>clipe (📎) → Localização</b> para marcar o pino no mapa.`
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
  delete session.candidates;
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

      if (data === 'chat_driver') {
        const { data: activeChatTrip } = await supabase
          .from('trips')
          .select('id, status, driver_name')
          .eq('passenger_chat_id', String(chatId))
          .in('status', ['ACCEPTED', 'ARRIVED', 'IN_PROGRESS'])
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();

        if (!activeChatTrip?.id) {
          await sendTelegramMessage(chatId, 'ℹ️ Você não possui uma corrida ativa no momento. Envie /start para solicitar uma corrida.');
        } else {
          await sendTelegramMessage(
            chatId,
            `💬 <b>Chat com o Motorista (${activeChatTrip.driver_name || 'Motorista'})</b>\n\nDigite agora mesmo a mensagem que você quer enviar para ele (ex.: <i>"Estou em frente ao portão"</i> ou <i>"Já estou descendo"</i>).`
          );
        }
        return NextResponse.json({ success: true });
      }

      // Seleção de um estabelecimento/endereço da lista sugerida
      if (data.startsWith('pick_')) {
        const idx = Number(data.replace('pick_', ''));
        if (!session || !session.candidates || !session.candidates[idx]) {
          await sendTelegramMessage(chatId, '❌ Opção expirada. Digite o nome do local novamente ou envie /start.');
          return NextResponse.json({ success: true });
        }

        const chosen = session.candidates[idx];

        if (session.searchTarget === 'origin') {
          session.origin = chosen.label;
          session.lat = chosen.lat;
          session.lon = chosen.lon;
          session.step = 'CONFIRM_ORIGIN';
          delete session.candidates;
          userSessions.set(chatId, session);

          const originKeyboard = {
            inline_keyboard: [
              [
                { text: '✅ Sim, é essa origem', callback_data: 'origin_yes' },
                { text: '🔄 Escolher outro', callback_data: 'origin_retry' }
              ]
            ]
          };

          await editTelegramMessage(
            chatId,
            messageId,
            `📍 <b>Origem selecionada:</b>\n${chosen.label}\n\nConfirma essa localização de <b>origem</b>?`,
            originKeyboard
          );
        } else {
          session.destination = chosen.label;
          session.destLat = chosen.lat;
          session.destLon = chosen.lon;
          session.step = 'CONFIRM_DESTINATION';
          delete session.candidates;
          userSessions.set(chatId, session);

          const destKeyboard = {
            inline_keyboard: [
              [
                { text: '✅ Sim, é esse destino', callback_data: 'dest_yes' },
                { text: '🔄 Escolher outro', callback_data: 'dest_retry' }
              ]
            ]
          };

          await editTelegramMessage(
            chatId,
            messageId,
            `🏁 <b>Destino selecionado:</b>\n${chosen.label}\n\nConfirma esse local de <b>destino</b>?`,
            destKeyboard
          );
        }

        return NextResponse.json({ success: true });
      }

      if (data === 'search_again') {
        if (!session) {
          await sendTelegramMessage(chatId, '❌ Sessão expirada. Envie /start para reiniciar.');
          return NextResponse.json({ success: true });
        }
        delete session.candidates;
        if (session.searchTarget === 'origin') {
          session.step = 'WAITING_LOCATION';
          userSessions.set(chatId, session);
          await editTelegramMessage(
            chatId,
            messageId,
            '🔎 Digite o nome do local de <b>origem</b> (ou envie pelo <b>clipe 📎 → Localização</b>):'
          );
        } else {
          session.step = 'WAITING_DESTINATION';
          userSessions.set(chatId, session);
          await editTelegramMessage(
            chatId,
            messageId,
            '🔎 Digite o nome do local de <b>destino</b> (ou envie pelo <b>clipe 📎 → Localização</b>):'
          );
        }
        return NextResponse.json({ success: true });
      }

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
        userSessions.set(chatId, { step: 'WAITING_LOCATION' });
        await editTelegramMessage(
          chatId,
          messageId,
          '🔄 <b>Origem descartada.</b>\n\nEnvie sua localização pelo <b>clipe (📎)</b> ou <b>digite o local de origem</b> em Patos de Minas.'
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
        delete session.candidates;
        userSessions.set(chatId, session);

        await editTelegramMessage(
          chatId,
          messageId,
          '🔄 <b>Destino descartado.</b>\n\n<b>Digite o nome do local/estabelecimento</b> ou envie o pino pelo <b>clipe (📎)</b>.'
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
            } else if (data.startsWith('retry_')) {
        const prevTripId = data.replace('retry_', '');
        const { data: prevTrip } = await supabase
          .from('trips')
          .select('*')
          .eq('id', prevTripId)
          .maybeSingle();

        if (!prevTrip || !prevTrip.origin_address || !prevTrip.destination_address) {
          await editTelegramMessage(
            chatId,
            messageId,
            '\u26A0\uFE0F N\u00E3o foi poss\u00EDvel localizar os dados da corrida anterior. Envie /start para solicitar uma nova corrida.'
          );
        } else {
          const retryPayload: any = {
            passenger_name: prevTrip.passenger_name || callbackQuery.from?.first_name || 'Passageiro',
            passenger_phone: prevTrip.passenger_phone || String(chatId),
            passenger_chat_id: String(chatId),
            origin_address: String(prevTrip.origin_address),
            destination_address: String(prevTrip.destination_address),
            origin_lat: prevTrip.origin_lat ?? null,
            origin_lon: prevTrip.origin_lon ?? null,
            fare_amount: Number(prevTrip.fare_amount ?? 11.49),
            distance_km: Number(prevTrip.distance_km ?? 3.0),
            status: 'PENDING',
            created_at: new Date().toISOString()
          };
          if (prevTrip.destination_lon !== undefined && prevTrip.destination_lon !== null) {
            retryPayload.destination_lon = prevTrip.destination_lon;
          }

          const { error: retryErr } = await supabase.from('trips').insert([retryPayload]).select();
          if (retryErr) {
            console.error('Erro ao reenviar corrida:', retryErr);
            await editTelegramMessage(
              chatId,
              messageId,
              '\u274C Erro ao reenviar a solicita\u00E7\u00E3o. Tente novamente em instantes.'
            );
          } else {
            await editTelegramMessage(
              chatId,
              messageId,
              '\u2705 <b>Nova solicita\u00E7\u00E3o enviada!</b>\n\n' +
              '\uD83D\uDCCD <b>Origem:</b> ' + String(prevTrip.origin_address) + '\n' +
              '\uD83C\uDFC1 <b>Destino:</b> ' + String(prevTrip.destination_address) + '\n' +
              '\uD83D\uDCB0 <b>Valor estimado:</b> R$ ' + Number(prevTrip.fare_amount ?? 11.49).toFixed(2) + '\n\n' +
              '\uD83D\uDD0D Buscando motorista dispon\u00EDvel...'
            );
          }
        }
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

    // 2. MENSAGENS DE TEXTO, VENUE OU LOCALIZAÇÃO GPS
    const message = body.message;
    if (!message) return NextResponse.json({ success: true });

    const chatId = message.chat.id;
    const text = message.text ? message.text.trim() : '';
    const location = message.location;
    const venue = message.venue;

    let session = userSessions.get(chatId) || { step: 'IDLE' };

    // Encaminhar resposta do passageiro para o motorista quando houver corrida ativa e sem fluxo de pedido aberto
    if (text && !text.startsWith('/') && (!session.step || session.step === 'IDLE')) {
      const { data: activePassengerTrip } = await supabase
        .from('trips')
        .select('id, status, passenger_name')
        .eq('passenger_chat_id', String(chatId))
        .in('status', ['ACCEPTED', 'ARRIVED', 'IN_PROGRESS'])
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (activePassengerTrip?.id) {
        await supabase.from('trip_messages').insert([{
          trip_id: activePassengerTrip.id,
          sender_role: 'passenger',
          sender_name: activePassengerTrip.passenger_name || message.from?.first_name || 'Passageiro',
          message: text
        }]);
        await sendTelegramMessage(chatId, '✅ <b>Mensagem enviada ao motorista!</b>');
        return NextResponse.json({ success: true });
      }
    }

    // COMANDO /start
    if (text === '/start') {
      userSessions.set(chatId, { step: 'WAITING_LOCATION' });

      await sendTelegramMessage(
        chatId,
        '🚖 <b>Bem-vindo ao XamaCar!</b>\n\n' +
        'Para solicitar uma corrida:\n' +
        '• Toque no <b>clipe (📎) → Localização</b> para enviar seu GPS atual;\n' +
        '• Ou <b>digite o nome do local/estabelecimento</b> de embarque em Patos de Minas.'
      );
      return NextResponse.json({ success: true });
    }

    // ORIGEM VIA GPS/PINO/VENUE
    if ((location || venue) && (session.step === 'WAITING_LOCATION' || session.step === 'CONFIRM_ORIGIN')) {
      let readableOrigin = '';
      let originLat: number | null = null;
      let originLon: number | null = null;

      if (venue) {
        const parsedVenue = formatVenueLocation(venue);
        readableOrigin = parsedVenue.name;
        originLat = parsedVenue.lat;
        originLon = parsedVenue.lon;
      } else if (location) {
        readableOrigin = await getReverseGeocode(location.latitude, location.longitude);
        originLat = location.latitude;
        originLon = location.longitude;
      }

      if (!readableOrigin || originLat === null || originLon === null) {
        await sendTelegramMessage(chatId, '⚠️ Não foi possível identificar a origem. Tente novamente pelo clipe (📎) ou digite o local.');
        return NextResponse.json({ success: true });
      }

      session = {
        step: 'CONFIRM_ORIGIN',
        lat: originLat,
        lon: originLon,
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

    // ORIGEM VIA BUSCA POR TEXTO (ESTABELECIMENTO / ENDEREÇO)
    if (text && (session.step === 'WAITING_LOCATION' || session.step === 'CONFIRM_ORIGIN')) {
      const results = await searchPlacesFocused(text);
      if (results.length === 0) {
        await sendTelegramMessage(
          chatId,
          `⚠️ Nenhum local encontrado para "<b>${text}</b>" em Patos de Minas.\nTente digitar outro nome/referência ou envie pelo <b>clipe (📎) → Localização</b>.`
        );
        return NextResponse.json({ success: true });
      }

      session.candidates = results;
      session.searchTarget = 'origin';
      userSessions.set(chatId, session);

      const rows = results.map((item, idx) => [
        { text: `${idx + 1}. ${item.label}`, callback_data: `pick_${idx}` }
      ]);
      rows.push([{ text: '🔎 Digitar outro local', callback_data: 'search_again' }]);

      await sendTelegramMessage(
        chatId,
        `📍 <b>Locais encontrados em Patos de Minas para "${text}":</b>\nToque na opção desejada para o embarque:`,
        { inline_keyboard: rows }
      );
      return NextResponse.json({ success: true });
    }

    // DESTINO VIA GPS/PINO/VENUE
    if ((location || venue) && (session.step === 'WAITING_DESTINATION' || session.step === 'CONFIRM_DESTINATION')) {
      let destName = '';
      let destLat: number | null = null;
      let destLon: number | null = null;

      if (venue) {
        const parsedVenue = formatVenueLocation(venue);
        destName = parsedVenue.name;
        destLat = parsedVenue.lat;
        destLon = parsedVenue.lon;
      } else if (location) {
        destName = await getReverseGeocode(location.latitude, location.longitude);
        destLat = location.latitude;
        destLon = location.longitude;
      }

      if (!destName || destLat === null || destLon === null) {
        await sendTelegramMessage(chatId, '⚠️ Destino inválido. Envie o pino pelo clipe (📎) ou digite o nome do destino.');
        return NextResponse.json({ success: true });
      }

      session.destination = destName;
      session.destLat = destLat;
      session.destLon = destLon;
      session.step = 'CONFIRM_DESTINATION';
      delete session.candidates;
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

    // DESTINO VIA BUSCA POR TEXTO (ESTABELECIMENTO / ENDEREÇO FOCADO EM PATOS DE MINAS)
    if (text && (session.step === 'WAITING_DESTINATION' || session.step === 'CONFIRM_DESTINATION')) {
      const results = await searchPlacesFocused(text, session.lat, session.lon);
      if (results.length === 0) {
        await sendTelegramMessage(
          chatId,
          `⚠️ Nenhum local encontrado para "<b>${text}</b>" em Patos de Minas.\nTente digitar outro nome/referência ou envie o pino pelo <b>clipe (📎) → Localização</b>.`
        );
        return NextResponse.json({ success: true });
      }

      session.candidates = results;
      session.searchTarget = 'destination';
      userSessions.set(chatId, session);

      const rows = results.map((item, idx) => [
        { text: `${idx + 1}. ${item.label}`, callback_data: `pick_${idx}` }
      ]);
      rows.push([{ text: '🔎 Digitar outro local', callback_data: 'search_again' }]);

      await sendTelegramMessage(
        chatId,
        `🏁 <b>Locais encontrados em Patos de Minas para "${text}":</b>\nToque no destino desejado:`,
        { inline_keyboard: rows }
      );
      return NextResponse.json({ success: true });
    }

    if (session.step === 'IDLE') {
      await sendTelegramMessage(chatId, '⚠️ Envie o comando /start para iniciar uma nova solicitação de corrida.');
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Erro no webhook:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
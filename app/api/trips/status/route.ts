import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://fqsgiqzeaelzvwjattnz.supabase.co';
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
const supabase = supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey) : null;

const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;

async function sendTelegramMessage(chatId: string | number, text: string, replyMarkup?: any) {
  if (!BOT_TOKEN || !chatId) return;
  const cleanChatId = String(chatId).trim();
  try {
    await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: cleanChatId,
        text,
        parse_mode: 'HTML',
        reply_markup: replyMarkup
      })
    });
  } catch (err) {
    console.error('Erro ao enviar mensagem no Telegram:', err);
  }
}

export async function POST(request: Request) {
  if (!supabase) return NextResponse.json({ error: 'Supabase nao configurado' }, { status: 500 });
  try {
    const body = await request.json();
    const { tripId, action, driverName, driverPhone, driverEmail, vehicleModel, vehiclePlate, finalFare, driverId, feeConfig } = body;

    if (!tripId || !action) {
      return NextResponse.json({ error: 'Parâmetros insuficientes' }, { status: 400 });
    }

    // Recusa individual: NÃO encerra a corrida globalmente nem notifica cancelamento ao passageiro
    if (action === 'DRIVER_REJECT') {
      const { data: currentTrip } = await supabase
        .from('trips')
        .select('id, status')
        .eq('id', tripId)
        .maybeSingle();

      return NextResponse.json({
        success: true,
        rejected: true,
        driverId: driverId || driverName || null,
        tripStatus: currentTrip?.status || 'PENDING'
      });
    }

    const { data: existingTrip } = await supabase
      .from('trips')
      .select('id, status, fare_amount, driver_name')
      .eq('id', tripId)
      .maybeSingle();

    const alreadyCompleted = existingTrip?.status === 'COMPLETED';
    let updateData: any = {};

    switch (action) {
      case 'ACCEPTED':
        updateData = { status: 'ACCEPTED', driver_name: driverName, driver_vehicle: vehicleModel, driver_plate: vehiclePlate };
        break;
      case 'EXPIRED':
        updateData = { status: 'EXPIRED' };
        break;
      case 'ARRIVED':
        updateData = { status: 'ARRIVED' };
        break;
      case 'START_TRIP':
        updateData = { status: 'IN_PROGRESS' };
        break;
      case 'COMPLETE_TRIP':
        updateData = { status: 'COMPLETED', fare_amount: finalFare || 11.49 };
        break;
      case 'DRIVER_CANCEL':
      case 'PASSENGER_CANCEL':
        updateData = { status: 'CANCELLED' };
        break;
      default:
        return NextResponse.json({ error: 'Ação inválida' }, { status: 400 });
    }

    let query = supabase.from('trips').update(updateData).eq('id', tripId);
    if (action === 'EXPIRED') {
      query = query.eq('status', 'PENDING');
    }

    const { data: updatedTrip, error: updateError } = await query.select().maybeSingle();

    if (updateError) {
      return NextResponse.json({ error: updateError.message }, { status: 500 });
    }

    if (action === 'EXPIRED' && !updatedTrip) {
      return NextResponse.json({ success: true, alreadyHandled: true });
    }

    const tripObj = updatedTrip || {};
    let chatId = tripObj.passenger_chat_id || tripObj.passenger_phone;

    if (!chatId) {
      const { data: directTrip } = await supabase.from('trips').select('passenger_chat_id, passenger_phone').eq('id', tripId).maybeSingle();
      if (directTrip) chatId = directTrip.passenger_chat_id || directTrip.passenger_phone;
    }

    if (chatId) {
      if (action === 'ACCEPTED') {
        const dName = driverName || tripObj.driver_name || 'Motorista';
        const dModel = vehicleModel || tripObj.driver_vehicle || 'Veículo Cadastrado';
        const dPlate = vehiclePlate || tripObj.driver_plate || 'ABC-1234';
        const cancelKeyboard = {
          inline_keyboard: [
            [{ text: '💬 Falar com o Motorista', callback_data: 'chat_driver' }],
            [{ text: '❌ Cancelar Corrida', callback_data: `cancel_${tripId}` }]
          ]
        };

        await sendTelegramMessage(chatId, `🎉 <b>Corrida Aceita!</b>\n\n🚗 <b>Motorista:</b> ${dName}\n🚙 <b>Veículo:</b> ${dModel}\n🪪 <b>Placa:</b> <code>${dPlate}</code>\n\nO motorista está a caminho do local de embarque! 📍\n\n💬 <i>Quer falar com o motorista? Toque em <b>Falar com o Motorista</b> ou digite sua mensagem aqui.</i>`, cancelKeyboard);
      } else if (action === 'ARRIVED') {
        await sendTelegramMessage(chatId, `🚖 <b>Seu motorista chegou!</b>\n\nO motorista já está aguardando no local de embarque. Por favor, dirija-se ao veículo! 🚗💨`);
      } else if (action === 'START_TRIP') {
        await sendTelegramMessage(chatId, `🚀 <b>Viagem Iniciada!</b>\n\nAproveite a corrida até o seu destino com a XamaCar. 🏁`);
      } else if (action === 'COMPLETE_TRIP' && !alreadyCompleted) {
        const fare = Number(tripObj.fare_amount || finalFare || 11.49).toFixed(2);
        const ratingKeyboard = { inline_keyboard: [[{ text: '⭐ 1', callback_data: `rate_${tripId}_1` }, { text: '⭐ 2', callback_data: `rate_${tripId}_2` }, { text: '⭐ 3', callback_data: `rate_${tripId}_3` }, { text: '⭐ 4', callback_data: `rate_${tripId}_4` }, { text: '⭐ 5', callback_data: `rate_${tripId}_5` }]] };
        await sendTelegramMessage(chatId, `🏁 <b>Viagem Finalizada com Sucesso!</b>\n\n💰 <b>Valor total a pagar:</b> R$ ${fare}\n\nPor favor, avalie o atendimento do motorista abaixo:`, ratingKeyboard);
      } else if (action === 'EXPIRED') {
        const retryKeyboard = {
          inline_keyboard: [[{ text: '\uD83D\uDD04 Solicitar Novamente', callback_data: 'retry_' + tripId }]]
        };
        await sendTelegramMessage(
          chatId,
          '\u23F3 <b>Solicita\u00E7\u00E3o Encerrada</b>\n\nConclu\u00EDmos 3 ciclos de busca e nenhum motorista aceitou sua corrida no momento. Toque abaixo para solicitar novamente sem preencher origem e destino:',
          retryKeyboard
        );
      } else if (action === 'DRIVER_CANCEL') {
        await sendTelegramMessage(chatId, `❌ <b>O motorista cancelou a corrida.</b>\n\nPedimos desculpas pelo transtorno. Envie /start para solicitar uma nova corrida.`);
      }
    }

    let newBalance: number | null = null;
    let feeDeducted = 0;

    if (action === 'COMPLETE_TRIP' && !alreadyCompleted) {
      const fareVal = Number(tripObj.fare_amount ?? finalFare ?? 11.49);
      let activeMode: 'fixed' | 'percent' = feeConfig?.activeMode === 'percent' ? 'percent' : 'fixed';
      let fixedVal = Number(feeConfig?.fixedFee ?? 2.0);
      let percentVal = Number(feeConfig?.percentFee ?? 10.0);

      try {
        const { data: globalSettings } = await supabase
          .from('settings')
          .select('fee_mode, fixed_fee, percent_fee')
          .eq('id', 1)
          .maybeSingle();

        if (globalSettings) {
          if (globalSettings.fee_mode === 'percent' || globalSettings.fee_mode === 'fixed') {
            activeMode = globalSettings.fee_mode;
          }
          if (globalSettings.fixed_fee !== undefined && globalSettings.fixed_fee !== null && !Number.isNaN(Number(globalSettings.fixed_fee))) {
            fixedVal = Number(globalSettings.fixed_fee);
          }
          if (globalSettings.percent_fee !== undefined && globalSettings.percent_fee !== null && !Number.isNaN(Number(globalSettings.percent_fee))) {
            percentVal = Number(globalSettings.percent_fee);
          }
        }
      } catch (e) {}

      feeDeducted = activeMode === 'percent'
        ? Number(((fareVal * percentVal) / 100).toFixed(2))
        : Number(fixedVal.toFixed(2));

      let drvRow: any = null;
      if (driverId) {
        const { data } = await supabase.from('drivers').select('id, name, full_name, phone, email, balance').eq('id', driverId).maybeSingle();
        drvRow = data;
      }
      if (!drvRow) {
        const targetName = (driverName || tripObj.driver_name || '').trim();
        const cleanPhone = String(driverPhone || '').replace(/\D/g, '');
        const cleanEmail = String(driverEmail || '').trim().toLowerCase();
        const { data: allDrivers } = await supabase.from('drivers').select('id, name, full_name, phone, email, balance');
        if (Array.isArray(allDrivers)) {
          drvRow = allDrivers.find((d: any) => {
            const dName = String(d.name || d.full_name || '').trim().toLowerCase();
            const dPhone = String(d.phone || '').replace(/\D/g, '');
            const dEmail = String(d.email || '').trim().toLowerCase();
            return (
              (cleanPhone && dPhone && dPhone === cleanPhone) ||
              (cleanEmail && dEmail && dEmail === cleanEmail) ||
              (targetName && dName && dName === targetName.toLowerCase())
            );
          }) || null;
        }
      }

      if (drvRow) {
        const currentBal = Number(drvRow.balance ?? 0);
        newBalance = Number((currentBal - feeDeducted).toFixed(2));
        const { error: balErr } = await supabase
          .from('drivers')
          .update({ balance: newBalance })
          .eq('id', drvRow.id);
        if (balErr) {
          console.error('Erro ao debitar saldo do motorista:', balErr);
          newBalance = null;
        }
      }
    }

    return NextResponse.json({ success: true, trip: updatedTrip, feeDeducted, newBalance });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Erro interno' }, { status: 500 });
  }
}
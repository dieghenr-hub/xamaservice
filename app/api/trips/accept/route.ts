import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://fqsgiqzeaelzvwjattnz.supabase.co';
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
const supabase = supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey) : null;

const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;

export async function POST(req: Request) {
  if (!supabase) return NextResponse.json({ error: 'Supabase nao configurado' }, { status: 500 });
  try {
    const { tripId, driverName, driverVehicle, driverPlate } = await req.json();

    // 1. Atualiza o status da corrida para ACCEPTED e salva os dados do motorista no Supabase
    const { data: trip, error: updateError } = await supabase
      .from('trips')
      .update({
        status: 'ACCEPTED',
        driver_name: driverName,
        driver_vehicle: driverVehicle,
        driver_plate: driverPlate
      })
      .eq('id', tripId)
      .select()
      .single();

    if (updateError || !trip) {
      console.error('Erro ao atualizar corrida para ACCEPTED:', updateError);
      return NextResponse.json({ success: false, error: updateError?.message || 'Corrida não encontrada' }, { status: 400 });
    }

    // 2. Envia notificação no Telegram informando o passageiro que o motorista aceitou + opção de iniciar chat
    const targetChatId = trip.passenger_chat_id || trip.passenger_phone;
    if (targetChatId && TELEGRAM_BOT_TOKEN) {
      await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: targetChatId,
          text: `🚗 **Motorista Encontrado!**\n\n👤 **Motorista:** ${driverName}\n🚙 **Veículo:** ${driverVehicle}\n🔢 **Placa:** ${driverPlate}\n\nO motorista está a caminho do local de origem.\n\n💬 *Precisa falar com o motorista? Basta digitar sua mensagem aqui mesmo no chat ou tocar no botão abaixo.*`,
          parse_mode: 'Markdown',
          reply_markup: {
            inline_keyboard: [
              [
                { text: '💬 Enviar mensagem ao motorista', callback_data: 'chat_driver' }
              ]
            ]
          }
        })
      });
    }

    return NextResponse.json({ success: true, trip });
  } catch (err: any) {
    console.error('Erro na API accept:', err);
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
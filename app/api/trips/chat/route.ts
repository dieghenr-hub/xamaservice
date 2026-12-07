import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://fqsgiqzeaelzvwjattnz.supabase.co';
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
const supabase = supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey) : null;

const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;

export async function POST(req: Request) {
  if (!supabase) return NextResponse.json({ error: 'Supabase nao configurado' }, { status: 500 });
  try {
    const body = await req.json();
    const tripId = String(body?.tripId || '').trim();
    const message = String(body?.message || '').trim();
    const driverName = String(body?.driverName || 'Motorista').trim();

    if (!tripId || !message) {
      return NextResponse.json({ error: 'tripId e message sao obrigatorios' }, { status: 400 });
    }

    const { data: trip, error: tripErr } = await supabase
      .from('trips')
      .select('id, status, passenger_chat_id, passenger_name')
      .eq('id', tripId)
      .maybeSingle();

    if (tripErr || !trip) {
      return NextResponse.json({ error: 'Corrida nao encontrada' }, { status: 404 });
    }

    const { data: inserted, error: insErr } = await supabase
      .from('trip_messages')
      .insert([{
        trip_id: tripId,
        sender_role: 'driver',
        sender_name: driverName,
        message
      }])
      .select()
      .single();

    if (insErr) {
      return NextResponse.json({ error: insErr.message }, { status: 500 });
    }

    let telegramSent = false;
    const chatId = trip.passenger_chat_id;
    if (TELEGRAM_BOT_TOKEN && chatId) {
      const safeMsg = message
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
      const safeDriver = driverName
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');

      const tgRes = await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: chatId,
          text: `🚖 <b>Mensagem do Motorista (${safeDriver}):</b>\n"${safeMsg}"\n\n<i>Responda aqui mesmo no chat para falar com ele.</i>`,
          parse_mode: 'HTML'
        })
      });
      telegramSent = tgRes.ok;
    }

    return NextResponse.json({ success: true, data: inserted, telegramSent });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Erro interno' }, { status: 500 });
  }
}
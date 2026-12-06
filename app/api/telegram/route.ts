import { NextRequest, NextResponse } from "next/server";
import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { avaliarMensagemChat } from "@/lib/antiContato";

const supabaseUrl =
process.env.SUPABASE_URL ||
process.env.NEXT_PUBLIC_SUPABASE_URL ||
"https://fqsgiqzeaelzvwjattnz.supabase.co";
const supabaseKey =
process.env.SUPABASE_SERVICE_ROLE_KEY ||
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
"";

const supabase: SupabaseClient | null =
supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey) : null;

const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const WEBHOOK_SECRET = process.env.TELEGRAM_WEBHOOK_SECRET;
const PATOS_VIEWBOX = "-46.62,-18.48,-46.42,-18.68";
const PATOS_CENTER = { lat: -18.5794, lon: -46.5184 };

async function sendTelegramMessage(
chatId: number | string,
text: string,
replyMarkup?: Record<string, unknown>
) {
if (!TELEGRAM_BOT_TOKEN || !chatId) return;
await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`, {
method: "POST",
headers: { "Content-Type": "application/json" },
body: JSON.stringify({
  chat_id: chatId,
  text,
  parse_mode: "HTML",
  ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
}),
});
}

async function answerCallbackQuery(callbackQueryId: string, text?: string) {
if (!TELEGRAM_BOT_TOKEN || !callbackQueryId) return;
await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/answerCallbackQuery`, {
method: "POST",
headers: { "Content-Type": "application/json" },
body: JSON.stringify({
  callback_query_id: callbackQueryId,
  text,
  show_alert: false,
}),
});
}

export async function POST(req: NextRequest) {
try {
if (WEBHOOK_SECRET) {
  const headerSecret = req.headers.get("x-telegram-bot-api-secret-token");
  if (headerSecret && headerSecret !== WEBHOOK_SECRET) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }
}

const update = await req.json();

if (update.callback_query) {
  const cq = update.callback_query;
  const chatId = String(cq.message?.chat?.id ?? "");
  const data: string = cq.data || "";

  if (data.startsWith("orc_aceitar:")) {
    const chamadoId = data.replace("orc_aceitar:", "");
    await processarConfirmacaoCliente(chamadoId, chatId, true);
    await answerCallbackQuery(cq.id, "Orçamento confirmado!");
    return NextResponse.json({ ok: true });
  }

  if (data.startsWith("orc_negar:")) {
    const chamadoId = data.replace("orc_negar:", "");
    await processarConfirmacaoCliente(chamadoId, chatId, false);
    await answerCallbackQuery(cq.id, "Orçamento recusado.");
    return NextResponse.json({ ok: true });
  }

  if (data.startsWith("cancelar_chamado:")) {
    const chamadoId = data.replace("cancelar_chamado:", "");
    await processarCancelamentoCliente(chamadoId, chatId);
    await answerCallbackQuery(cq.id, "Chamado cancelado.");
    return NextResponse.json({ ok: true });
  }

  await answerCallbackQuery(cq.id);
  return NextResponse.json({ ok: true });
}

if (update.message && update.message.text) {
  const chatId = String(update.message.chat.id);
  const texto: string = update.message.text;

  if (texto.startsWith("/start")) {
    await sendTelegramMessage(
      chatId,
      `<b>XamaService</b> ativo em Patos de Minas - MG (${PATOS_CENTER.lat.toFixed(4)}, ${PATOS_CENTER.lon.toFixed(4)}). Envie o serviço desejado (ex: elétrica, hidráulica, alvenaria ou limpeza de piscina) e o bairro.`
    );
    return NextResponse.json({ ok: true });
  }

  const chamadoAtivo = await buscarChamadoAtivoCliente(chatId);

  if (chamadoAtivo) {
    const avaliacao = avaliarMensagemChat(texto);
    if (avaliacao.bloqueado) {
      await sendTelegramMessage(
        chatId,
        `⚠️ <b>Mensagem bloqueada:</b> não é permitido enviar telefones, contatos ou links no chat (${avaliacao.motivo}).`
      );
      return NextResponse.json({ ok: true });
    }

    if (supabase) {
      await supabase.from("trip_messages").insert([
        {
          trip_id: chamadoAtivo.id,
          sender_role: "passenger",
          sender_name: "Cliente",
          message: texto,
        },
      ]);
    }
    return NextResponse.json({ ok: true });
  }

  await sendTelegramMessage(
    chatId,
    `Recebido no <b>XamaService</b> (área ${PATOS_VIEWBOX}). Informe a categoria do serviço, o bairro e a descrição.`
  );
  return NextResponse.json({ ok: true });
}

return NextResponse.json({ ok: true });
} catch (err) {
console.error("Erro no webhook do XamaService:", err);
return NextResponse.json({ ok: false }, { status: 500 });
}
}

async function buscarChamadoAtivoCliente(chatId: string) {
if (!supabase) return null;
const { data, error } = await supabase
.from("trips")
.select("id, status")
.eq("passenger_chat_id", chatId)
.in("status", [
  "em_negociacao",
  "aguardando_confirmacao_cliente",
  "pronto_para_deslocamento",
  "em_deslocamento",
  "em_execucao",
])
.order("created_at", { ascending: false })
.limit(1)
.maybeSingle();

if (error) {
console.error("Erro ao buscar chamado ativo no Supabase:", error.message);
return null;
}
return data;
}

async function processarConfirmacaoCliente(
chamadoId: string,
chatId: string,
aceitou: boolean
) {
if (!supabase) return;
const { data: chamado } = await supabase
.from("trips")
.select("id, status")
.eq("id", chamadoId)
.maybeSingle();

if (!chamado || chamado.status !== "aguardando_confirmacao_cliente") {
return;
}

if (aceitou) {
await supabase
  .from("trips")
  .update({ status: "pronto_para_deslocamento" })
  .eq("id", chamadoId);

await sendTelegramMessage(
  chatId,
  "✅ <b>Orçamento confirmado!</b> Endereço completo liberado ao prestador e botão <b>Realizar Serviço</b> habilitado no painel.",
  {
    inline_keyboard: [
      [
        {
          text: "❌ Cancelar chamado",
          callback_data: `cancelar_chamado:${chamadoId}`,
        },
      ],
    ],
  }
);
} else {
await supabase
  .from("trips")
  .update({ status: "em_negociacao" })
  .eq("id", chamadoId);

await sendTelegramMessage(
  chatId,
  "Orçamento recusado. O prestador foi notificado para ajustar a proposta."
);
}
}

async function processarCancelamentoCliente(chamadoId: string, chatId: string) {
if (!supabase) return;
const { data: chamado } = await supabase
.from("trips")
.select("id, status")
.eq("id", chamadoId)
.maybeSingle();

if (!chamado) return;

if (chamado.status === "em_execucao") {
await sendTelegramMessage(
  chatId,
  "⚠️ A tarefa já foi iniciada no local e o crédito já foi debitado. O cancelamento direto não é mais permitido."
);
return;
}

await supabase.from("trips").update({ status: "cancelado" }).eq("id", chamadoId);
await sendTelegramMessage(
chatId,
"Chamado cancelado antes de Iniciar Tarefa, sem prejuízo de crédito ao prestador."
);
}
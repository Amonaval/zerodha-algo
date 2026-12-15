/**
 * ProfileBriefService — per-profile morning Telegram brief (V1 Step 5).
 *
 * Order: market regime -> watchlist changes -> research candidates (<=3) -> footer.
 * Materiality gate: a full brief is sent only when at least one watchlist stock has a
 * HIGH/MEDIUM change. Otherwise a single short "nothing material changed" line is sent
 * (the cron runs once a day, so that is at most once per day). Empty watchlist: nothing sent.
 * Plain price moves never trigger a message.
 */
const fs = require('fs');
const path = require('path');
const logger = require('../utils/logger');
const todayService = require('./today.service');
const telegramService = require('./telegram.service');

const PROFILES_DIR = path.join(__dirname, '../../profiles');
const MAX_ATTENTION = 5;   // keep the message short; the rest is "+N more"
const MAX_RESEARCH = 3;
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const FOOTER = '<i>Market intelligence for research. Not investment advice.</i>';

function marketLine(m) {
  if (!m) return '';
  const pct = x => (x?.changePct != null ? ` ${x.changePct >= 0 ? '+' : ''}${Number(x.changePct).toFixed(2)}%` : '');
  const parts = [];
  if (m.nifty) parts.push(`NIFTY${pct(m.nifty)}`);
  if (m.bankNifty) parts.push(`BANK NIFTY${pct(m.bankNifty)}`);
  if (m.regime?.vix != null) parts.push(`VIX ${Number(m.regime.vix).toFixed(1)} (${esc(m.regime.condition)})`);
  return parts.length ? `📊 ${parts.join(' · ')}` : '';
}

/** Pure: build the brief from a getToday() result. Returns { send, kind, message }. */
function buildBrief(today) {
  if (!today.watchlistCount) return { send: false, kind: 'empty', message: null };
  const head = `🌅 <b>${esc(process.env.APP_NAME || 'EquitySaar')} — your morning</b>\n${marketLine(today.market)}`.trim();
  const att = today.needAttention || [];

  if (!att.length) {
    const n=today.unchangedCount??(today.unchanged||[]).length;
    const wait=(today.pending||[]).length;
    const complete=today.complete===true && wait===0 && n===today.watchlistCount;
    const line=complete ? `No material change across the monitored daily signals for ${n} stocks.` : 'No confirmed material events in the evaluated data; coverage is incomplete.';
    return {send:true,kind:complete?'quiet':'incomplete',message:[head,line,wait?`${wait} stocks could not be fully evaluated.`:'',FOOTER].filter(Boolean).join('\n\n')};
  }

  const lines = att.slice(0, MAX_ATTENTION).map(s => {
    const top = s.events.filter(e => e.significance !== 'low').slice(0, 2).map(e => esc(e.detail)).join('; ');
    return `• <b>${esc(s.symbol)}</b> — ${top}`;
  });
  if (att.length > MAX_ATTENTION) lines.push(`…and ${att.length - MAX_ATTENTION} more in the app`);
  const sections = [head, `🔎 <b>${att.length} of your stocks need attention</b>\n${lines.join('\n')}`];

  const unchanged = today.unchangedCount ?? today.unchanged.length;
  if (unchanged) sections.push(`${unchanged} other stocks: no material change in monitored signals.`);
  if (today.pending?.length) sections.push(`${today.pending.length} stocks could not be fully evaluated.`);

  const research = (today.research || []).slice(0, MAX_RESEARCH);
  if (research.length) {
    sections.push('💡 <b>Worth a look (research priority, not a signal)</b>\n' +
      research.map(r => `• ${esc(r.symbol)} — priority ${r.score}${r.reasons?.length ? ': ' + esc(r.reasons[0]) : ''}`).join('\n'));
  }
  sections.push(FOOTER);
  return { send: true, kind: 'material', message: sections.join('\n\n') };
}

async function previewFor(profile) {
  return buildBrief(await todayService.getToday(profile));
}

async function sendAll() {
  if (!fs.existsSync(PROFILES_DIR)) return [];
  const results = [];
  for (const name of fs.readdirSync(PROFILES_DIR)) {
    const cfgPath = path.join(PROFILES_DIR, name, 'config.json');
    if (!fs.existsSync(cfgPath)) continue;
    try {
      const tg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'))?.trading?.notifications?.telegram;
      if (!tg?.enabled || !tg.botToken || !tg.chatId) continue;
      const brief = await previewFor(name);
      if (!brief.send) { results.push({ name, kind: brief.kind, sent: false }); continue; }
      telegramService.registerBot(tg.chatId, tg.botToken, true);
      await telegramService.sendMessage(tg.chatId, brief.message);
      results.push({ name, kind: brief.kind, sent: true });
    } catch (err) {
      logger.error(`[ProfileBrief] ${name} failed: ${err.message}`);
      results.push({ name, sent: false, error: err.message });
    }
  }
  return results;
}

module.exports = { buildBrief, previewFor, sendAll };

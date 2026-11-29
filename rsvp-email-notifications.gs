/**
 * RSVP email notifications for Major Tom's 60th.
 *
 * Paste this into the Google Form's Apps Script editor (Form → ⋮ → Apps Script),
 * then run `setup` once. After that, every new RSVP sends you an email with
 * the guest's answers and a running headcount.
 */

// Who gets the emails. Leave empty ('') to send to the Google account that runs setup.
// To send to more than one person, separate with commas: 'me@gmail.com, partner@gmail.com'
const NOTIFY_EMAIL = '';

/** Run this ONE time. It connects the form to the email sender. */
function setup() {
  const form = FormApp.getActiveForm();
  // Remove any old copies of the trigger so you never get duplicate emails.
  ScriptApp.getProjectTriggers()
    .filter((t) => t.getHandlerFunction() === 'onRsvp')
    .forEach((t) => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('onRsvp').forForm(form).onFormSubmit().create();
  Logger.log('All set! New RSVPs will be emailed to ' + recipient_());
}

/** Runs automatically every time someone submits the form. */
function onRsvp(e) {
  const answers = {};
  const lines = [];
  e.response.getItemResponses().forEach((ir) => {
    const title = ir.getItem().getTitle();
    let value = ir.getResponse();
    if (Array.isArray(value)) value = value.join(', ');
    value = String(value || '').trim();
    answers[title] = value;
    lines.push({ title: title, value: value || '—' });
  });

  const name = find_(answers, /name/i) || 'Someone';
  const attending = find_(answers, /there|attend|coming/i) || '';
  const party = find_(answers, /how many|party/i) || '';
  const isYes = /^yes/i.test(attending);
  const isNo = /^no/i.test(attending);

  const emoji = isYes ? '🎸' : isNo ? '😢' : '📬';
  const status = isYes ? 'is coming' : isNo ? "can't make it" : 'responded';
  const subject = emoji + ' RSVP: ' + name + ' ' + status + (isYes && party ? ' (party of ' + party + ')' : '');

  const totals = headcount_();

  const rows = lines.map((l) =>
    '<tr><td style="padding:8px 16px 8px 0;color:#6b6b6b;vertical-align:top;">' + esc_(l.title) +
    '</td><td style="padding:8px 0;font-weight:600;">' + esc_(l.value).replace(/\n/g, '<br>') + '</td></tr>'
  ).join('');

  const html =
    '<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;color:#1a1a1c;">' +
    '<h2 style="margin:0 0 12px;">' + emoji + ' ' + esc_(name) + ' ' + status + '</h2>' +
    '<table style="border-collapse:collapse;">' + rows + '</table>' +
    '<p style="margin:20px 0 0;padding:12px 16px;background:#f2ece2;border-radius:6px;">' +
    '<b>Headcount so far:</b> ' + totals.people + ' ' + (totals.people === 1 ? 'person' : 'people') +
    ' coming (' + totals.yes + ' RSVP' + (totals.yes === 1 ? '' : 's') + ') · ' +
    totals.no + " can't make it</p>" +
    '<p style="margin:16px 0 0;"><a href="' + FormApp.getActiveForm().getEditUrl().replace(/\/edit.*$/, '/edit#responses') +
    '">See all responses</a></p></div>';

  const text = name + ' ' + status + '\n\n' +
    lines.map((l) => l.title + ': ' + l.value).join('\n') +
    '\n\nHeadcount so far: ' + totals.people + ' coming (' + totals.yes + ' RSVPs), ' + totals.no + " can't make it";

  MailApp.sendEmail({ to: recipient_(), subject: subject, body: text, htmlBody: html, name: 'Major Tom RSVPs' });
}

/** Adds up every response so far. */
function headcount_() {
  let yes = 0, no = 0, people = 0;
  FormApp.getActiveForm().getResponses().forEach((r) => {
    const a = {};
    r.getItemResponses().forEach((ir) => { a[ir.getItem().getTitle()] = String(ir.getResponse() || ''); });
    const attending = find_(a, /there|attend|coming/i) || '';
    if (/^yes/i.test(attending)) {
      yes++;
      people += Math.max(1, parseInt(find_(a, /how many|party/i), 10) || 1);
    } else if (/^no/i.test(attending)) {
      no++;
    }
  });
  return { yes: yes, no: no, people: people };
}

function find_(answers, pattern) {
  const key = Object.keys(answers).find((k) => pattern.test(k));
  return key ? answers[key] : '';
}

function recipient_() {
  return NOTIFY_EMAIL || Session.getEffectiveUser().getEmail();
}

function esc_(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

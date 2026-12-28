import { decodeJwt } from "jose";

// Display only. Never use unverified claims to configure the Worker or authorize requests.
function hints(assertion) {
  if (!assertion) return null;
  try {
    const { iss, aud } = decodeJwt(assertion);
    const team =
      typeof iss === "string" &&
      /^https:\/\/([a-z0-9-]{1,63})\.cloudflareaccess\.com\/?$/.exec(iss)?.[1];
    const audience = Array.isArray(aud) && aud.length === 1 ? aud[0] : aud;
    if (
      team &&
      typeof audience === "string" &&
      /^[a-f0-9]{64}$/i.test(audience)
    )
      return { team, audience };
  } catch {}
  return null;
}

export function setupPage(request) {
  const values = hints(request.headers.get("Cf-Access-Jwt-Assertion"));
  const content = values
    ? `
  <p>הערכים הבאים התקבלו בבקשה הנוכחית וטרם אומתו. יש לבדוק שהם שייכים ליישום שלכם ב־Cloudflare Access לפני השמירה.</p>
  <label>TEAM<input readonly dir="ltr" value="${values.team}"></label>
  <label>AUD<textarea readonly dir="ltr" rows="4">${values.audience}</textarea></label>
  <p>להעתקה, לחצו לחיצה ארוכה על הערך ובחרו הכול.</p>
  <p>ב־Cloudflare פתחו את roy-delivery ובחרו Settings ← Runtime variables and secrets ← Production. הוסיפו את שני המשתנים כטקסט ושמרו באמצעות Deploy.</p>`
    : `<p>לא נמצאו פרטי הזדהות מתאימים. בדקו שהגנת Access מופעלת עבור All traffic ופתחו את האתר בחלון פרטי כדי להתחבר מחדש.</p>`;
  return new Response(
    `<!doctype html><html lang="he" dir="rtl"><meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>הגדרת גישה</title><style>body{background:#f6f6f6;color:#222;font:17px/1.55 Arial;margin:0 auto;max-width:490px;padding:18px}main{background:white;border-radius:16px;border-top:5px solid #ff751f;padding:20px}h1{font-size:24px;margin:0}label{display:block;font-weight:bold;margin-top:12px}input,textarea{display:block;box-sizing:border-box;width:100%;font:16px/1.5 monospace;padding:10px;border:1px solid #ccc;border-radius:8px;overflow-wrap:anywhere}</style>
  <main><h1>השלמת הגדרת הגישה</h1>${content}</main></html>`,
    {
      status: 403,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Content-Security-Policy":
          "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
        "Cache-Control": "private, no-store",
      },
    },
  );
}

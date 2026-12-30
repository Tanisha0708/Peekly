# Peekly

Peekly shows the five accounts that replied to you or mentioned you most in a sample from X. It cannot tell who silently looked at your profile. The site includes a working demo, read-only X OAuth, a 7-day and 30-day ranking, an image export and a button that opens an editable X draft.

## Try it on Windows

Install [Node.js 24](https://nodejs.org/) and extract the ZIP. Open PowerShell in the folder containing package.json. No external packages or database are needed.

```powershell
npm.cmd run dev
```

Open [http://127.0.0.1:3000](http://127.0.0.1:3000) and click **Try demo**. Press Ctrl+C to stop. Run `npm.cmd test` for the automated checks. On macOS or Linux use `npm` in place of `npm.cmd`.

## Deploy to Vercel

1. Put the extracted project in a GitHub repo. Keep package.json, vercel.json, api, public and lib together at the project root. Never commit a real .env.local file.
2. Import the repository at [Vercel](https://vercel.com/new). Select **Other** for the framework, use Node 24 and leave the build command empty. The project specifies public as the output directory. Deploy the whole project so Vercel creates both API functions. A static-only upload will not support sign-in.
3. Visit the production URL and try the demo. Copy the final HTTPS origin, for example `https://your-project.vercel.app`. Use one stable domain throughout the next steps. If the host redirects to a www address, use that final address.
4. Open the [X Developer Console](https://developer.x.com/) and create an app or select one you control. Enable OAuth 2.0 user authentication. Choose a **Web App** with a confidential client and read-only permissions. Use the production origin for the website URL and add the exact callback below, replacing the example domain. Do not add a trailing slash.

   ```text
   https://your-project.vercel.app/api/callback
   ```

   The app requests only `tweet.read` and `users.read`. Copy the OAuth 2.0 client ID and client secret. The OAuth 1.0 API key and a bearer token are different credentials. If X asks for policy links, the site opens its notices at `/#privacy` and `/#terms`. Review and customize these notices for your hosting and contact details before launch.
5. Generate a random 64-character hexadecimal session secret locally. Keep the result private.

   ```powershell
   node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
   ```

6. In Vercel, add these project environment variables for Production. Keep both secrets on the server.

   | Variable | Value |
   | --- | --- |
   | APP_URL | The HTTPS origin, for example https://your-project.vercel.app |
   | X_CLIENT_ID | OAuth 2.0 client ID |
   | X_CLIENT_SECRET | OAuth 2.0 client secret |
   | SESSION_SECRET | The random hex string from step 5 |

7. Check the [X API usage and pricing](https://docs.x.com/x-api/getting-started/pricing) for your account. Live requests can spend **your** developer credits whenever a visitor connects. Check access to user lookup and mentions. Set a spending limit before sharing the site. Consider rate limiting /api/peek and /api/callback at the host for a public launch.
8. Redeploy after setting environment variables. Visit the same production domain and click **Connect with X**. Approve the read-only request and compare a few results with recent interactions. Try clearing the results and cancelling authorization. The demo works even if credentials are absent.

### Optional local X login

Register `http://127.0.0.1:3000/api/callback` as an additional callback if supported by your X app. Run `Copy-Item .env.example .env.local` in PowerShell. Fill in the three blank values with local credentials and an independently generated session secret. Restart the dev server and use 127.0.0.1 consistently. If a local URL is unavailable, use the HTTPS production URL for the live test.

## What is counted

- One call to [the mentions timeline](https://docs.x.com/x-api/users/get-mentions) reads up to 100 recent posts over the past 30 days. A busy profile may only cover part of that period. Both filters use the same sample, so changing periods makes no extra X requests.
- Each direct reply to the signed-in account adds one reply. Other eligible posts in the timeline add one mention. No post can score twice. Reposts, the user’s own posts, unavailable authors, duplicates and out-of-window posts do not count.
- The header total includes all eligible accounts. The ranking shows at most five, sorted by count, latest interaction and then handle. No filler accounts appear in live results.
- Likes, bookmarks, DMs, follows and silent views are not part of the calculation. The demo uses illustrative data.
- **Share on X** opens a text draft. To include the artwork, choose **Save card**, download the PNG and attach it manually in X. Public handles are optional. Handles marked protected or missing visibility information stay anonymous in exports.

## How it works

The project uses HTML, CSS, JavaScript and Node.js built-ins. All fonts and illustrations are local. DM Sans is distributed under its included SIL Open Font License.

| File or folder | Purpose |
| --- | --- |
| public/ | Site, demo, card generator, artwork and fonts |
| api/peek.js | Starts sign-in and delivers the report |
| api/callback.js | Validates the OAuth callback, exchanges the code and reads the account and mentions |
| lib/session.js | Configuration and temporary encrypted cookies |
| lib/ranking.js | Scoring and filtering |
| server.js | Local server, also usable with npm start on a Node host with environment variables |
| test/ | Built-in Node test suite with mock X responses |

[OAuth 2.0 with PKCE](https://docs.x.com/fundamentals/authentication/oauth-2-0/user-access-token) keeps the password on X. A temporary HttpOnly cookie holds sign-in state for up to 10 minutes. A second encrypted cookie delivers the ranking for up to 90 seconds and is cleared when read. Access tokens and raw posts are not saved. Clearing results removes the report from the page. It does not revoke X permissions. Users can revoke access in X under Connected apps. Keep callback URLs containing codes out of custom logs.

## Troubleshooting

- **Sign-in isn’t configured** — verify all four environment variables, check SESSION_SECRET is 64 hexadecimal characters with no whitespace and redeploy.
- **Domain mismatch or expired login** — match APP_URL to the final origin exactly, allow cookies and avoid starting a second login in another tab. Use the production address instead of a temporary Vercel preview link.
- **X denied access** — check OAuth 2.0 client type, callback, credentials, read permissions and X API access. A 402 indicates a billing issue and a 429 indicates rate limiting.
- **Empty results** — try 30 days. X may not return posts for every account. No sample data is substituted during a live run.
- **Image saving** — the generated PNG is displayed in the dialog. If the browser blocks downloads, right-click or long-press the image and save it directly.

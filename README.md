# Peekly

Enter a public X handle or a public X post URL. Peekly draws up to five people from the 20 most frequent direct repliers in a sample of recent conversations. This is a daily draw, not a profile visitor tracker.

Run Node 24 with `npm run dev` and visit http://127.0.0.1:3000. Run `npm test` for offline checks. Vercel project root uses the Other preset, public directory and api/peek.js. No API keys, OAuth, database or paid X API calls. Remove old credentials from deployment settings and revoke old X app secrets.

## Data and limits

GET /api/peek?q=handle uses the unofficial [FxTwitter API](https://docs.fxembed.com/api/twitter/) to request a timeline of 20 posts and up to six conversations with replies. A permalink skips timeline lookup. Only a first page of replies per conversation is used, which may favor popular replies. The sample is incomplete. Provider access, availability and usage limits can change. Check terms and hosting limits before promoting the service. Public lookups may be cached for ten minutes. No fallback to paid queries or fabricated accounts.

Each distinct reply to a sampled post adds one unit of weight. Exclude self-replies, protected authors, duplicates and reposts. For the last 7 or 30 days, pick five without replacement using exponential keys seeded by UTC date, target and author, then display the selection by descending count. With identical inputs, the same day yields the same draw. Results can change as posts enter or leave the sample. Images load from X's image servers. DM Sans license in public/fonts.

On upstream server errors, Peekly tries the alternate timeline with replies enabled. If the service is offline, users can paste a ranked list of @handles in the browser. This separate mode uses decreasing weights by list position and displays original rank instead of measured replies.

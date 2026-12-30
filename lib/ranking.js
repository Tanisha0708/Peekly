const DAY = 86400000;
export const validHandle = name => typeof name === 'string' && /^[A-Za-z0-9_]{1,15}$/.test(name);

export function rank(me, timeline, now = Date.now()) {
  const users = new Map((timeline.includes?.users || []).map(u => [u.id, u]));
  const posts = (timeline.data || []).slice(0, 100);
  const seen = new Set();
  let incomplete = !!timeline.errors?.length;
  const events = [];
  for (const post of posts) {
    if (seen.has(post.id) || post.author_id === me.id ||
        post.referenced_tweets?.some(t => t.type === 'retweeted')) continue;
    seen.add(post.id);
    const user = users.get(post.author_id);
    const time = Date.parse(post.created_at);
    if (!validHandle(user?.username) || !Number.isFinite(time)) {
      incomplete = true;
      continue;
    }
    if (time > now || time < now - 30 * DAY) continue;
    events.push({handle:user.username, time, private: user.protected !== false,
      reply:post.in_reply_to_user_id === me.id});
  }
  function period(days) {
    const rows = new Map();
    let total = 0;
    for (const e of events) {
      if (e.time < now - days * DAY) continue;
      const row = rows.get(e.handle) || {handle:e.handle, private:e.private, replies:0, mentions:0, latest:0};
      row[e.reply ? 'replies' : 'mentions']++;
      row.latest = Math.max(row.latest, e.time);
      rows.set(e.handle, row);
      total++;
    }
    const top = [...rows.values()].sort((a,b) =>
      b.replies + b.mentions - a.replies - a.mentions ||
      b.latest - a.latest || a.handle.localeCompare(b.handle, 'en')
    ).slice(0,5).map(({latest,...row})=>row);
    return {total, top};
  }
  return {
    handle:me.username, incomplete, capped:!!timeline.meta?.next_token || posts.length >= 100,
    scanned:posts.length, 7:period(7), 30:period(30)
  };
}

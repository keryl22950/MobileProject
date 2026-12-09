export function activeMention(text, caret) {
  const match = /(?:^|\s)@([^@\s]{0,30})$/u.exec(text.slice(0, caret));
  return match ? { start: caret - match[1].length - 1, end: caret, query: match[1] } : null;
}

export function reviseMentions(before, after, mentions) {
  if (before === after) return mentions;
  let start = 0;
  while (start < Math.min(before.length, after.length) && before[start] === after[start]) start++;
  let end = before.length;
  let nextEnd = after.length;
  while (end > start && nextEnd > start && before[end - 1] === after[nextEnd - 1]) {
    end--;
    nextEnd--;
  }
  const shift = nextEnd - end;
  return mentions.flatMap((tag) => {
    if (tag.end <= start) return [tag];
    if (tag.start >= end) return [{ ...tag, start: tag.start + shift, end: tag.end + shift }];
    return [];
  });
}

export function insertMention(text, mentions, range, member) {
  const label = `@${member.name}`;
  const next = text.slice(0, range.start) + label + ' ' + text.slice(range.end);
  return {
    text: next,
    mentions: [
      ...reviseMentions(text, next, mentions),
      {
        uid: member.id,
        start: range.start,
        end: range.start + label.length,
      },
    ],
    caret: range.start + label.length + 1,
  };
}

export function mentionedMembers(mentions, members, sender) {
  const allowed = new Set(members.map(({ id }) => id));
  return [...new Set(mentions.map(({ uid }) => uid))].filter((uid) => uid !== sender && allowed.has(uid)).slice(0, 5);
}

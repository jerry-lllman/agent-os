export interface Mention {
  key: string; // '@_user_1'
  name: string; // 名称。 如 'MyBot'
  openId: string; // 'ou_xxx'
}

export function parseMentions(raw: any[] | undefined): Mention[] {
  if (!raw?.length) return [];
  return raw.map((m) => ({
    key: m.key,
    name: m.name ?? "",
    openId: m.id?.open_id ?? "",
  }));
}

export function resolveMentions(text: string, mentions: Mention[]): string {
  let resolved = text;
  for (const m of mentions) {
    resolved = resolved.replaceAll(m.key, `@${m.name}`)
  }
  return resolved.trim()
}

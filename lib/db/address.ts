/**
 * Splits a copied Supabase address. The password may be missing, a placeholder,
 * or contain characters that are not valid in a URL. Throws a helpful message.
 */
export function parseAddress(text: string) {
  const address = text.trim().replace(/^DATABASE_URL\s*=\s*/, "").replace(/^["']|["']$/g, "");
  const match = /^postgres(?:ql)?:\/\/([^:@/]+)(?::(.*))?@([^:@/]+)(?::(\d+))?\/(\w+)/.exec(address);
  if (!match) throw new Error("That is not a database address. It should start with postgresql://");
  const [, user, password = "", host, port = "5432", name] = match;
  const local = host === "localhost" || host === "127.0.0.1";
  if (!local && !host.endsWith(".pooler.supabase.com")) {
    throw new Error('That is not the pooler address. In Supabase, choose "Transaction pooler" and copy it again.');
  }
  return {
    host,
    password: /^$|^\[.*\]$|^YOUR.PASSWORD$/i.test(password) ? null : password,
    // Port 5432 on the same host is the session pooler; the app needs the transaction pooler.
    withPassword: (secret: string) =>
      `postgresql://${user}:${encodeURIComponent(secret)}@${host}:${local ? port : "6543"}/${name}`,
  };
}

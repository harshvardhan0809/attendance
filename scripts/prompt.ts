/**
 * Reads lines from the terminal. It stays in raw mode until close(), because
 * switching modes between prompts can drop fast typing or show a password.
 */
export function openPrompt() {
  const { stdin, stdout } = process;
  const typed: string[] = [];
  let wake = () => {};
  const onData = (chunk: string) => {
    // Drop paste markers and keys such as arrows, which arrive as escape sequences.
    typed.push(...chunk.replace(/\x1b\[[0-9;]*[A-Za-z~]/g, ""));
    wake();
  };
  const close = () => {
    stdin.off("data", onData);
    stdin.setRawMode(false);
    stdin.pause();
  };
  stdin.setEncoding("utf8");
  stdin.setRawMode(true);
  stdin.on("data", onData);
  stdin.resume();

  async function read(question: string, echo: boolean) {
    stdout.write(question);
    let value: string[] = [];
    for (;;) {
      const char = typed.shift();
      if (char === undefined) await new Promise<void>((resolve) => (wake = resolve));
      else if (char === "\r" || char === "\n") {
        stdout.write("\n");
        return value.join("");
      } else if (char === "\x03" || char === "\x04") {
        close();
        console.log("\nCancelled. Nothing was changed.");
        process.exit(130);
      } else if (char === "\x7f" || char === "\b") {
        if (value.pop() !== undefined && echo) stdout.write("\b \b");
      } else if (char === "\x15") {
        if (echo) stdout.write("\b \b".repeat(value.length));
        value = [];
      } else if (char >= " ") {
        value.push(char);
        if (echo) stdout.write(char);
      }
    }
  }
  return {
    ask: async (question: string) => (await read(question, true)).trim(),
    askHidden: (question: string) => read(question, false),
    close,
  };
}

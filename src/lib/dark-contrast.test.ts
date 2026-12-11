import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import test from "node:test";

// Dark mode text must pass WCAG AA (4.5:1) on every surface: page, cards, raised
// menus and fields, and the tinted backgrounds of accent badges.
const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");

function block(selector: string): string {
  const start = css.indexOf(`\n${selector} {`);
  assert.ok(start >= 0, selector);
  return css.slice(start, css.indexOf("}", start));
}

function token(body: string, name: string): string | null {
  const match = body.match(new RegExp(`--${name}:\\s*([^;]+);`));
  return match ? match[1]!.trim() : null;
}

const root = block(":root");
const dark = block("html.dark");

function darkValue(name: string): string {
  const value = token(dark, name) ?? token(root, name);
  assert.ok(value, name);
  return value.startsWith("var(--") ? darkValue(value.slice(6, -1)) : value;
}

function rgb(value: string): number[] {
  assert.match(value, /^#[0-9a-f]{6}$/i, value);
  return [1, 3, 5].map((index) => parseInt(value.slice(index, index + 2), 16));
}

function mix(a: number[], b: number[], share: number): number[] {
  return a.map((value, index) => Math.round(value * share + b[index]! * (1 - share)));
}

function luminance(color: number[]): number {
  const [r, g, b] = color.map((value) => {
    const channel = value / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

function contrast(a: number[], b: number[]): number {
  const [light, darkest] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light! + 0.05) / (darkest! + 0.05);
}

function passes(label: string, fg: number[], bg: number[]) {
  const ratio = contrast(fg, bg);
  assert.ok(ratio >= 4.5, `${label}: ${ratio.toFixed(2)}`);
}

const surfaces = {
  page: rgb(darkValue("bg")),
  card: rgb(darkValue("bg-card")),
  raised: rgb(darkValue("bg-raised")),
};
const text = rgb(darkValue("text"));
const muted = rgb(darkValue("text-muted"));
const accent = rgb(darkValue("accent"));
const hover = rgb(darkValue("accent-hover"));
const warm = rgb(darkValue("accent-warm"));
const good = rgb(darkValue("good"));
const onAccent = rgb(darkValue("on-accent"));
const divider = rgb(darkValue("divider"));

test("dark palette is the agreed neutral near black", () => {
  assert.equal(darkValue("bg"), "#0d0d0d");
  assert.equal(darkValue("bg-card"), "#171717");
  assert.equal(darkValue("bg-raised"), "#1f1f1f");
  assert.equal(darkValue("border"), "#2a2a2a");
  assert.equal(darkValue("divider"), "#2a2a2a");
  assert.equal(darkValue("text"), "#ededed");
  assert.equal(darkValue("text-muted"), "#a3a3a3");
});

test("dark surfaces, text and grays have no warm tint", () => {
  for (const name of ["bg", "bg-card", "bg-raised", "border", "divider", "text", "text-muted", "on-accent", "status-ghosted", "status-parked"]) {
    const [r, g, b] = rgb(darkValue(name));
    assert.ok(r === g && g === b, `${name} is ${darkValue(name)}, not a neutral gray`);
  }
});

test("dark text, muted text and accents pass AA on page, cards and raised surfaces", () => {
  const colors = { text, muted, accent, "accent-hover": hover, "accent-warm": warm, good };
  for (const [surface, bg] of Object.entries(surfaces)) {
    for (const [name, fg] of Object.entries(colors)) passes(`${name} on ${surface}`, fg, bg);
  }
});

test("dark accent text passes AA on its own 10% and 15% tints over every surface", () => {
  for (const [surface, bg] of Object.entries(surfaces)) {
    for (const share of [0.1, 0.15]) {
      passes(`accent on ${share} tint over ${surface}`, accent, mix(accent, bg, share));
      passes(`accent-warm on ${share} tint over ${surface}`, warm, mix(warm, bg, share));
    }
  }
});

test("dark badges and buttons pass AA", () => {
  for (const [name, fill] of [["accent", accent], ["accent-hover", hover], ["accent-warm", warm]] as const) {
    passes(`on-accent on ${name}`, onAccent, fill);
  }
  passes("ghosted badge", rgb("#ffffff"), rgb(darkValue("status-ghosted")));
  passes("parked badge", rgb(darkValue("bg-dark")), rgb(darkValue("status-parked")));
  passes("lead badge", muted, divider);
  for (const [surface, bg] of Object.entries(surfaces)) passes(`declined badge over ${surface}`, text, mix(accent, bg, 0.35));
});

test("dark status text (errors, success, warnings) passes AA on every surface and its own tints", () => {
  const status = {
    danger: rgb(darkValue("danger")),
    success: rgb(darkValue("success")),
    warning: rgb(darkValue("warning")),
    "warning-text": rgb(darkValue("warning-text")),
  };
  for (const [surface, bg] of Object.entries(surfaces)) {
    for (const [name, fg] of Object.entries(status)) {
      passes(`${name} on ${surface}`, fg, bg);
      for (const share of [0.1, 0.15]) passes(`${name} on ${share} tint over ${surface}`, fg, mix(fg, bg, share));
    }
    // The match "changed" badge: warning text on a 15% warning tint.
    passes(`warning-text on warning tint over ${surface}`, status["warning-text"], mix(status.warning, bg, 0.15));
  }
});

test("dark status badges pass AA and status dots pass the 3:1 non-text minimum", () => {
  passes("on-warning on warning badge", rgb(darkValue("on-warning")), rgb(darkValue("warning")));
  passes("score 50+ badge", rgb(darkValue("score-mid-text")), rgb(darkValue("score-mid-bg")));
  for (const [surface, bg] of Object.entries(surfaces)) {
    for (const name of ["danger", "success", "warning-dot", "status-off"]) {
      const ratio = contrast(rgb(darkValue(name)), bg);
      assert.ok(ratio >= 3, `${name} dot on ${surface}: ${ratio.toFixed(2)}`);
    }
  }
  const [r, g, b] = rgb(darkValue("status-off"));
  assert.ok(r === g && g === b, "status-off is a neutral gray in dark mode");
});

test("light status colors keep their old values", () => {
  assert.deepEqual(
    ["danger", "success", "warning", "warning-text", "warning-dot", "on-warning", "status-off", "score-mid-bg", "score-mid-text"].map((name) => token(root, name)),
    ["#b33a3a", "#2f7d4a", "#c4841d", "#9a6512", "#c48a12", "#ffffff", "#8a8178", "#e8d7c3", "#6b4e32"],
  );
});

test("no hardcoded status colors are left in components", () => {
  const dir = new URL("../components/", import.meta.url);
  for (const file of readdirSync(dir).filter((name) => name.endsWith(".tsx"))) {
    const source = readFileSync(new URL(file, dir), "utf8");
    assert.doesNotMatch(source, /(text|bg|border)-\[#[0-9a-fA-F]{3,8}\]/, file);
    assert.doesNotMatch(source, /#(b33a3a|c4841d|2f7d4a|c48a12|9a6512|e0b062|ef8a8a|6cc08b)\b/i, file);
  }
});

test("light mode keeps its palette and still passes AA", () => {
  assert.equal(token(root, "bg"), "#f8f3eb");
  assert.equal(token(root, "bg-card"), "#fdfbf7");
  assert.equal(token(root, "bg-raised"), "var(--bg-card)");
  assert.equal(token(root, "text"), "#2a2420");
  const lightCard = rgb(token(root, "bg-card")!);
  passes("light accent on card", rgb(token(root, "accent")!), lightCard);
  passes("light accent-warm on card", rgb(token(root, "accent-warm")!), lightCard);
  passes("light on-accent on accent", rgb(token(root, "on-accent")!), rgb(token(root, "accent")!));
});

test("light warning text passes AA on light cards, and card follow-up lines use it", () => {
  const lightCard = rgb(token(root, "bg-card")!);
  passes("light warning-text on card", rgb(token(root, "warning-text")!), lightCard);
  // The plain warning amber is for borders and fills, not text on cards.
  assert.ok(contrast(rgb(token(root, "warning")!), lightCard) < 4.5);
  const card = readFileSync(new URL("../components/Card.tsx", import.meta.url), "utf8");
  assert.match(card, /"text-accent-warm" : "text-warning-text"/);
  assert.doesNotMatch(card, /"text-warning"/);
});

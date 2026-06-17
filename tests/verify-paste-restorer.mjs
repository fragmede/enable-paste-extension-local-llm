import { createServer } from "node:http";
import { mkdir, rm } from "node:fs/promises";
import { createReadStream } from "node:fs";
import { extname, join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const rootDir = resolve(new URL("..", import.meta.url).pathname);
const testsDir = join(rootDir, "tests");
const extensionPath = join(rootDir, "paste-restorer");
const chromiumPath = process.env.CHROMIUM_PATH || "/opt/homebrew/bin/chromium";
const headed = process.env.HEADLESS === "0" || process.env.HEADED === "1";
const blockerModes = ["keydown", "paste", "document-paste", "beforeinput", "inline"];

const mimeTypes = new Map([
  [".html", "text/html; charset=utf-8"],
  [".js", "text/javascript; charset=utf-8"]
]);

function createStaticServer() {
  const server = createServer((request, response) => {
    const pathname = new URL(request.url, "http://127.0.0.1").pathname;
    const filePath = join(testsDir, pathname === "/" ? "paste-blocker.html" : pathname);
    response.setHeader("Content-Type", mimeTypes.get(extname(filePath)) || "application/octet-stream");
    createReadStream(filePath)
      .on("error", () => {
        response.statusCode = 404;
        response.end("Not found");
      })
      .pipe(response);
  });

  return new Promise(resolveServer => {
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      resolveServer({ server, origin: `http://127.0.0.1:${address.port}` });
    });
  });
}

async function pasteInto(page, selector, text) {
  const modifier = process.platform === "darwin" ? "Meta" : "Control";
  await page.locator(selector).click();
  await page.evaluate(value => navigator.clipboard.writeText(value), text);
  await page.keyboard.press(`${modifier}+V`);
  await page.waitForTimeout(150);
}

async function readEditable(page, selector) {
  return page.locator(selector).evaluate(element => {
    if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement) {
      return element.value;
    }
    return element.textContent;
  });
}

async function runCase(origin, withExtension) {
  const userDataDir = join(tmpdir(), `paste-restorer-${withExtension ? "on" : "off"}-${Date.now()}`);
  await mkdir(userDataDir, { recursive: true });

  const args = withExtension
    ? [`--disable-extensions-except=${extensionPath}`, `--load-extension=${extensionPath}`]
    : [];

  const context = await chromium.launchPersistentContext(userDataDir, {
    executablePath: chromiumPath,
    headless: !headed,
    args
  });

  try {
    await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin });
    const results = {};

    for (const mode of blockerModes) {
      const page = await context.newPage();
      await page.goto(`${origin}/paste-blocker.html?block=${mode}`);
      await pasteInto(page, "#field", `${mode}-input`);
      await pasteInto(page, "#textarea", `${mode}-textarea`);
      await pasteInto(page, "#editable", `${mode}-editable`);

      results[mode] = {
        input: await readEditable(page, "#field"),
        textarea: await readEditable(page, "#textarea"),
        editable: await readEditable(page, "#editable"),
        blockedEvents: await page.evaluate(() => window.blockedEvents)
      };

      await page.close();
    }

    return results;
  } finally {
    await context.close();
    await rm(userDataDir, { recursive: true, force: true });
  }
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

const { server, origin } = await createStaticServer();

try {
  const blocked = await runCase(origin, false);
  for (const mode of blockerModes) {
    assert(blocked[mode].input === "", `Expected blocked input paste for ${mode}, got ${JSON.stringify(blocked[mode].input)}`);
    assert(blocked[mode].textarea === "", `Expected blocked textarea paste for ${mode}, got ${JSON.stringify(blocked[mode].textarea)}`);
    assert(blocked[mode].editable === "", `Expected blocked contenteditable paste for ${mode}, got ${JSON.stringify(blocked[mode].editable)}`);
    assert(blocked[mode].blockedEvents.length > 0, `Expected the ${mode} blocker to observe paste attempts`);
  }

  const restored = await runCase(origin, true);
  for (const mode of blockerModes) {
    assert(restored[mode].input === `${mode}-input`, `Expected restored input paste for ${mode}, got ${JSON.stringify(restored[mode].input)}`);
    assert(restored[mode].textarea === `${mode}-textarea`, `Expected restored textarea paste for ${mode}, got ${JSON.stringify(restored[mode].textarea)}`);
    assert(restored[mode].editable === `${mode}-editable`, `Expected restored contenteditable paste for ${mode}, got ${JSON.stringify(restored[mode].editable)}`);
    assert(restored[mode].blockedEvents.length === 0, `Expected ${mode} blockers to be bypassed, got ${restored[mode].blockedEvents.join(", ")}`);
  }

  console.log(JSON.stringify({ blocked, restored }, null, 2));
} finally {
  await new Promise(resolveClose => server.close(resolveClose));
}

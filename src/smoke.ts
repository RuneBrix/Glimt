import { _electron } from "playwright-core";
import { resolve } from "node:path";
import { strict as assert } from "node:assert";
async function smoke() {
  const dir = resolve(".smoke", crypto.randomUUID());
  const launch = () =>
    _electron.launch({
      executablePath: process.argv[2] || require("electron"),
      args: [...(process.argv[2] ? [] : ["."]), "--user-data-dir=" + dir],
    });
  let app = await launch();
  try {
    let w = await app.firstWindow();
    w.setDefaultTimeout(10000);
    w.on("pageerror", console.error);
    const click = (s: string) =>
      w.getByRole("button", { name: s, exact: true }).first().click();
    await w.getByText("Fredagsmix", { exact: true }).waitFor();
    await w.screenshot({ path: resolve(".smoke/home.png") });
    await click("Opret ny quiz");
    await w.getByPlaceholder("Quizzens titel").fill("Test");
    await w.locator(".tile").first().click();
    await w.locator("textarea").first().fill("Hej");
    await w.locator("textarea").nth(1).fill("Svar");
    await w
      .locator("input[type=file]")
      .first()
      .setInputFiles(resolve(".smoke/home.png"));
    await w.locator("img").waitFor();
    await click("Færdig");
    await click("Gem");
    await w.getByText("Quiz gemt").waitFor();
    const destination = resolve(dir, "Test.quizpack");
    await app.evaluate(({ dialog }, path) => {
      Object.assign(dialog, {
        showSaveDialog: async () => ({ canceled: false, filePath: path }),
        showOpenDialog: async () => ({ canceled: false, filePaths: [path] }),
      });
    }, destination);
    await click("Eksporter");
    await w.getByText("Quiz eksporteret").waitFor();
    await click("Hovedmenu");
    await click("Importer quiz");
    await w.getByText("Importeret i biblioteket").waitFor();
    await w.locator(".tile").first().click();
    await w.waitForFunction(
      () => !!document.querySelector("img")?.naturalWidth,
    );
    await click("Færdig");
    await click("Hovedmenu");
    await click("Spil en quiz");
    await w
      .locator(".entry")
      .filter({ hasText: "Fredagsmix" })
      .getByText("Spil", { exact: true })
      .click();
    await w.getByPlaceholder("Hold 1").fill("Blå");
    await click("Start spillet");
    await w.locator(".tile").first().click();
    await click("Vis svar");
    await click("+100");
    await click("Pause");
    await app.close();
    app = await launch();
    w = await app.firstWindow();
    w.setDefaultTimeout(10000);
    await click("Genoptag spil");
    await w.getByText("Stockholm").waitFor();
    await click("Afslut spørgsmål");
    await click("+100");
    await click("Fortryd");
    await click("−100");
    await click("Fortryd");
    await w.locator(".tile[data-done=true]").first().click();
    await click("Afslut spørgsmål");
    assert.equal(await w.locator(".tile[data-done=true]").count(), 1);
    for (let i = 1; i < 25; i++) {
      await w.locator(".tile").nth(i).click();
      await click("Vis svar");
      await click("Afslut spørgsmål");
    }
    assert.equal(await w.locator(".results h1").innerText(), "Blå vinder!");
    await click("Tilbage til pladen");
    await w.locator(".tile").last().click();
    await click("Afslut spørgsmål");
    await w.locator(".results").waitFor();
    console.log("OK: editor, bibliotek, genoptagelse, 25 felter og vinder");
  } finally {
    await app
      .evaluate(({ dialog }) => {
        Object.assign(dialog, { showMessageBoxSync: () => 2 });
      })
      .catch(() => {});
    await app.close();
  }
}
smoke().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});

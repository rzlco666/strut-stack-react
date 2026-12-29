import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { ProgressBar } from "../primitives/Progress";

describe("ProgressBar accessible name", () => {
  test("falls back aria-label to label when provided", () => {
    const html = renderToStaticMarkup(
      <ProgressBar value={75} label="Storage quota" />,
    );
    expect(html).toContain('role="progressbar"');
    expect(html).toContain('aria-label="Storage quota"');
  });

  test("prefers explicit aria-label over label", () => {
    const html = renderToStaticMarkup(
      <ProgressBar
        value={50}
        label="Quota"
        aria-label="Webhook delivery rate"
      />,
    );
    expect(html).toContain('aria-label="Webhook delivery rate"');
  });

  test("forwards aria-labelledby without overriding with aria-label", () => {
    const html = renderToStaticMarkup(
      <ProgressBar value={25} label="Quota" aria-labelledby="quota-heading" />,
    );
    expect(html).toContain('aria-labelledby="quota-heading"');
    expect(html).not.toContain('aria-label="Quota"');
  });
});

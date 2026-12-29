import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { Select } from "../primitives/Select";

describe("Select passthrough attributes (A4)", () => {
  test("forwards id (unique on trigger), name (Root only), and aria attributes", () => {
    const html = renderToStaticMarkup(
      <Select
        value=""
        onValueChange={() => {}}
        options={[{ value: "sd", label: "SD" }]}
        id="education-level"
        name="educationLevel"
        aria-invalid={true}
        aria-describedby="err-educationLevel"
        aria-labelledby="lbl-educationLevel"
        aria-required={true}
        aria-label="Jenjang pendidikan"
      />,
    );

    const idMatches = html.match(/id="education-level"/g) ?? [];
    expect(idMatches.length).toBe(1);
    expect(html).toContain('role="combobox"');
    expect(html).toContain('name="educationLevel"');
    const triggerMatch = html.match(/<button[^>]*role="combobox"[^>]*>/);
    expect(triggerMatch?.[0]).toContain('id="education-level"');
    expect(triggerMatch?.[0]).not.toContain('name="educationLevel"');
    expect(html).toContain('aria-invalid="true"');
    expect(html).toContain('aria-describedby="err-educationLevel"');
    expect(html).toContain('aria-labelledby="lbl-educationLevel"');
    expect(html).toContain('aria-required="true"');
    expect(html).toContain('aria-label="Jenjang pendidikan"');
  });
});

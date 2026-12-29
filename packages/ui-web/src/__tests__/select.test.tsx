import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { Select } from "../primitives/Select";

describe("Select passthrough attributes (A4)", () => {
  test("forwards id, name, aria-invalid, aria-describedby, aria-labelledby, aria-required, and aria-label to trigger", () => {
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

    expect(html).toContain('id="education-level"');
    expect(html).toContain('name="educationLevel"');
    expect(html).toContain('aria-invalid="true"');
    expect(html).toContain('aria-describedby="err-educationLevel"');
    expect(html).toContain('aria-labelledby="lbl-educationLevel"');
    expect(html).toContain('aria-required="true"');
    expect(html).toContain('aria-label="Jenjang pendidikan"');
  });
});

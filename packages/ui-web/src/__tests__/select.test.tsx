import { describe, expect, spyOn, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { assertSelectAccessibleName, Select } from "../primitives/Select";

describe("Select passthrough attributes & label rendering", () => {
  test("forwards id (unique on trigger), name (Root only), and aria attributes with aria-label", () => {
    const html = renderToStaticMarkup(
      <Select
        value=""
        onValueChange={() => {}}
        options={[{ value: "sd", label: "SD" }]}
        id="education-level"
        name="educationLevel"
        aria-invalid={true}
        aria-describedby="err-educationLevel"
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
    expect(html).toContain('aria-required="true"');
    expect(html).toContain('aria-label="Jenjang pendidikan"');
  });

  test("renders visible <label> associated via htmlFor and aria-labelledby when label prop is passed", () => {
    const html = renderToStaticMarkup(
      <Select
        value="sd"
        onValueChange={() => {}}
        options={[{ value: "sd", label: "SD" }]}
        label="Jenjang pendidikan"
      />,
    );
    expect(html).toContain("<label");
    expect(html).toContain("Jenjang pendidikan");
    expect(html).toContain('aria-labelledby="');
    expect(html).toContain('for="');
  });
});

describe("assertSelectAccessibleName runtime guard (ADR-007 layer 2)", () => {
  function withNodeEnv(env: string, fn: () => void) {
    const prev = process.env.NODE_ENV;
    process.env.NODE_ENV = env;
    try {
      fn();
    } finally {
      if (prev === undefined) {
        delete process.env.NODE_ENV;
      } else {
        process.env.NODE_ENV = prev;
      }
    }
  }

  test("throws in NODE_ENV=test for empty, whitespace-only, and dangling aria-labelledby", () => {
    withNodeEnv("test", () => {
      expect(() =>
        assertSelectAccessibleName({ hasLabelProp: false, ariaLabel: "" }),
      ).toThrow(/empty or whitespace/);
      expect(() =>
        assertSelectAccessibleName({
          hasLabelProp: false,
          ariaLabel: "   \t\n",
        }),
      ).toThrow(/empty or whitespace/);
      expect(() =>
        assertSelectAccessibleName({
          hasLabelProp: true,
          labelEl: { textContent: "   " } as unknown as HTMLElement,
        }),
      ).toThrow(/empty or whitespace/);

      const fakeDoc = {
        getElementById: () => null,
      } as unknown as Document;
      expect(() =>
        assertSelectAccessibleName({
          hasLabelProp: false,
          ariaLabelledBy: "missing-label-id",
          doc: fakeDoc,
        }),
      ).toThrow(/missing-label-id/);
    });
  });

  test("logs console.error without throwing in NODE_ENV=development", () => {
    const errorSpy = spyOn(console, "error").mockImplementation(() => {});
    try {
      withNodeEnv("development", () => {
        expect(() =>
          assertSelectAccessibleName({ hasLabelProp: false, ariaLabel: "" }),
        ).not.toThrow();
        expect(errorSpy).toHaveBeenCalledTimes(1);
      });
    } finally {
      errorSpy.mockRestore();
    }
  });

  test("is a no-op in NODE_ENV=production", () => {
    const errorSpy = spyOn(console, "error").mockImplementation(() => {});
    try {
      withNodeEnv("production", () => {
        expect(() =>
          assertSelectAccessibleName({ hasLabelProp: false, ariaLabel: "" }),
        ).not.toThrow();
        expect(errorSpy).toHaveBeenCalledTimes(0);
      });
    } finally {
      errorSpy.mockRestore();
    }
  });
});

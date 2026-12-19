/** Resolve the primary language of an Orca or system locale. */
export function localeLanguage(locale: string | null | undefined): UiLanguage {
  const tag = (locale ?? "").trim().toLowerCase().replace(/_/g, "-");
  if (/^zh-(hant|tw|hk|mo)(-|$)/.test(tag)) return "zh-Hant";
  const primary = tag.split("-", 1)[0];
  return primary === "ru" || primary === "zh" ? primary : "en";
}

export const LANGUAGE_LABELS = { en: "English", ru: "Русский", zh: "中文（简体）", "zh-Hant": "繁體中文（台灣）" } as const;
export const FORMAT_LOCALES = { en: "en", ru: "ru", zh: "zh-CN", "zh-Hant": "zh-TW" } as const;

export const INTERFACE_LANGUAGES = ["auto", "en", "ru", "zh", "zh-Hant"] as const;
export type InterfaceLanguage = (typeof INTERFACE_LANGUAGES)[number];
export type UiLanguage = Exclude<InterfaceLanguage, "auto">;

export function interfaceLanguageSetting(value: unknown): InterfaceLanguage {
  return value === "en" || value === "ru" || value === "zh" || value === "zh-Hant" || value === "auto" ? value : "ru";
}

export function resolveInterfaceLanguage(value: unknown, locale?: string | null): UiLanguage {
  const setting = interfaceLanguageSetting(value);
  return setting === "auto" ? localeLanguage(locale) : setting;
}

type Catalogue = { readonly [name: string]: string | Catalogue };
type Vars = Readonly<Record<string, string | number>>;
type PluralSuffix = "zero" | "one" | "two" | "few" | "many" | "other";

export type CatalogueShape<T> = {
  [K in keyof T]: T[K] extends string ? string : CatalogueShape<T[K]>;
} & {
  [K in keyof T & string as K extends `${infer Base}_other` ? `${Base}_few` | `${Base}_many` : never]?: string;
};

type Paths<T> = { [K in keyof T & string]: T[K] extends string ? K : `${K}.${Paths<T[K]>}` }[keyof T & string];
type Family<K> = K extends `${infer Base}_${PluralSuffix}` ? Base : K;
export type MessageKey<T> = Family<Paths<T>>;

function lookup(tree: Catalogue | undefined, path: string): string | undefined {
  let node: string | Catalogue | undefined = tree;
  for (const part of path.split(".")) {
    node = node && typeof node === "object" && Object.hasOwn(node, part) ? node[part] : undefined;
  }
  return typeof node === "string" ? node : undefined;
}

const intl = (language: UiLanguage) => ({
  numbers: new Intl.NumberFormat(FORMAT_LOCALES[language]),
  plurals: new Intl.PluralRules(FORMAT_LOCALES[language]),
});
const formats = { en: intl("en"), ru: intl("ru"), zh: intl("zh"), "zh-Hant": intl("zh-Hant") };

export function translator<T extends Catalogue>(catalogues: { en: T; ru: Catalogue; zh: Catalogue; "zh-Hant"?: Catalogue }, language: UiLanguage) {
  const { numbers } = formats[language];
  return (key: MessageKey<T>, vars: Vars = {}): string => {
    const count = vars.count;
    const resource = (locale: UiLanguage) => {
      const tree = catalogues[locale];
      if (typeof count === "number") {
        const category = formats[locale].plurals.select(count);
        const plural = lookup(tree, `${key}_${category}`) ?? lookup(tree, `${key}_other`);
        if (plural !== undefined) return plural;
      }
      return lookup(tree, key);
    };
    const message = resource(language) ?? resource("en") ?? key;
    return message.replace(/\{\{(\w+)\}\}/g, (_, name: string) => {
      if (!Object.hasOwn(vars, name)) return "";
      const value = vars[name];
      // Identifiers and board sequence numbers must stay literal when interpolated.
      return typeof value === "number" && name !== "seq" && name !== "subject" ? numbers.format(value) : String(value);
    });
  };
}

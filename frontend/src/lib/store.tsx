"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { api, type Category, type Condition, type EventCode, type Gender, type Meta } from "./api";

export interface SearchState {
  category: Category;
  gender: Gender;
  age_group: string;
  event: EventCode;
}

interface Store {
  meta: Meta | null;
  metaError: string | null;
  search: SearchState;
  setSearch: (s: Partial<SearchState>) => void;
  cmp: { a: Condition; b: Condition };
  setCmp: (c: { a: Condition; b: Condition }) => void;
}

const DEFAULT_YEAR = 2024;
const defaultSearch: SearchState = { category: "soldier", gender: "M", age_group: "~25", event: "run_3km" };
const defaultCmp = {
  a: { year: DEFAULT_YEAR, category: "soldier", gender: "M", age_group: "~25", grade: "1급" } as Condition,
  b: { year: DEFAULT_YEAR, category: "soldier", gender: "M", age_group: "36-40", grade: "1급" } as Condition,
};

const Ctx = createContext<Store | null>(null);
const KEY = "fitmap:v1";

function readSaved(): Partial<Pick<Store, "search" | "cmp">> {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) ?? "{}");
  } catch {
    return {};
  }
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [meta, setMeta] = useState<Meta | null>(null);
  const [metaError, setMetaError] = useState<string | null>(null);
  const [search, setSearchState] = useState<SearchState>(defaultSearch);
  const [cmp, setCmp] = useState(defaultCmp);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const saved = readSaved();
    /* eslint-disable react-hooks/set-state-in-effect -- sessionStorage는 마운트 이후에만 읽을 수 있다 */
    if (saved.search) setSearchState({ ...defaultSearch, ...saved.search });
    if (saved.cmp) setCmp(saved.cmp);
    setHydrated(true);
    /* eslint-enable react-hooks/set-state-in-effect */
    api.meta().then(setMeta).catch((e) => setMetaError(String(e)));
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      sessionStorage.setItem(KEY, JSON.stringify({ search, cmp }));
    } catch {
      /* 저장 불가 환경은 무시 */
    }
  }, [search, cmp, hydrated]);

  const setSearch = (s: Partial<SearchState>) => setSearchState((prev) => ({ ...prev, ...s }));

  return <Ctx.Provider value={{ meta, metaError, search, setSearch, cmp, setCmp }}>{children}</Ctx.Provider>;
}

export function useStore() {
  const v = useContext(Ctx);
  if (!v) throw new Error("StoreProvider missing");
  return v;
}

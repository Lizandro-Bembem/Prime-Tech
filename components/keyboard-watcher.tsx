"use client";
import { useEffect } from "react";

const TYPING = /^(INPUT|TEXTAREA|SELECT)$/;
const NOT_TYPING = new Set(["checkbox", "radio", "button", "submit", "reset", "file", "range", "color", "image", "hidden"]);

/**
 * Marca <html class="kb-open"> enquanto um campo de texto está em foco no celular.
 * No iPhone, as barras fixas sobem junto com o teclado e cobrem o campo; o CSS as
 * esconde enquanto essa classe existir.
 */
export function KeyboardWatcher() {
  useEffect(() => {
    if (!window.matchMedia("(pointer: coarse)").matches) return;
    const isTyping = (el: EventTarget | null) => {
      if (!(el instanceof HTMLElement) || !TYPING.test(el.tagName)) return false;
      return !(el instanceof HTMLInputElement && NOT_TYPING.has(el.type));
    };
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onIn = (e: FocusEvent) => {
      if (!isTyping(e.target)) return;
      clearTimeout(timer);
      document.documentElement.classList.add("kb-open");
    };
    const onOut = () => {
      // pequeno atraso: ao pular de um campo para outro, não pisca
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (!isTyping(document.activeElement)) document.documentElement.classList.remove("kb-open");
      }, 120);
    };
    document.addEventListener("focusin", onIn);
    document.addEventListener("focusout", onOut);
    return () => {
      document.removeEventListener("focusin", onIn);
      document.removeEventListener("focusout", onOut);
      clearTimeout(timer);
    };
  }, []);
  return null;
}

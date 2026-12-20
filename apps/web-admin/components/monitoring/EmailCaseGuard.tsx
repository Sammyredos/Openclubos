"use client";

import { useEffect } from "react";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const INLINE_EMAIL_REGEX = /\b[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}\b/;
const SKIP_TAGS = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "SVG", "INPUT", "TEXTAREA", "SELECT", "OPTION"]);

function tagEmailElement(el: Element) {
  if (SKIP_TAGS.has(el.tagName)) return;
  if (el.childElementCount > 0) return;
  const text = (el.textContent || "").trim();
  if (!text) return;
  if (EMAIL_REGEX.test(text) || INLINE_EMAIL_REGEX.test(text)) {
    if (el.getAttribute("data-email") !== "true") {
      el.setAttribute("data-email", "true");
    }
  } else if (el.hasAttribute("data-email")) {
    el.removeAttribute("data-email");
  }
}

function scanSubtree(root: Node) {
  if (root.nodeType === Node.ELEMENT_NODE) {
    const el = root as Element;
    if (SKIP_TAGS.has(el.tagName)) return;
    if (el.childElementCount === 0) {
      tagEmailElement(el);
      return;
    }
    const candidates = el.querySelectorAll("p, span, div, a, td, li, dd, small");
    for (let i = 0; i < candidates.length; i++) {
      tagEmailElement(candidates[i]);
    }
  } else if (root.nodeType === Node.TEXT_NODE && root.parentElement) {
    tagEmailElement(root.parentElement);
  }
}

/**
 * Ensures rendered email addresses across both web-admin and mobile-preview
 * are always stamped with `data-email="true"` so global `text-transform: capitalize`
 * never capitalizes email addresses.
 */
export function EmailCaseGuard() {
  useEffect(() => {
    if (typeof document === "undefined") return;
    scanSubtree(document.body);

    let rafId: number | null = null;
    const pendingNodes = new Set<Node>();

    const flush = () => {
      rafId = null;
      pendingNodes.forEach((n) => scanSubtree(n));
      pendingNodes.clear();
    };

    const observer = new MutationObserver((mutations) => {
      for (const m of mutations) {
        if (m.type === "characterData" && m.target) {
          pendingNodes.add(m.target);
        } else if (m.type === "childList") {
          m.addedNodes.forEach((n) => pendingNodes.add(n));
        }
      }
      if (pendingNodes.size > 0 && rafId === null) {
        rafId = window.requestAnimationFrame(flush);
      }
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
    });

    return () => {
      observer.disconnect();
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, []);

  return null;
}

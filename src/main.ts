import "@fontsource-variable/manrope/index.css";
import { mount } from "svelte";
import App from "./App.svelte";
import "./style.css";

const saved = localStorage.getItem("skin-theme");
const initial =
  saved === "dark" || saved === "light"
    ? saved
    : window.matchMedia?.("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";
document.documentElement.dataset.theme = initial;

mount(App, { target: document.getElementById("app")! });

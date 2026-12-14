import "@fontsource-variable/manrope/index.css";
import { mount } from "svelte";
import App from "./App.svelte";
import "./style.css";
import { resolveInitialTheme } from "./themes.ts";

document.documentElement.dataset.theme = resolveInitialTheme();

mount(App, { target: document.getElementById("app")! });

/// <reference types="astro/client" />

declare namespace App {
  interface Locals {
    /** The signed-in Desk editor, set by the middleware on /desk pages. */
    editor?: import("./lib/desk/auth").Editor;
    /** Contact details, home page and long pages as edited on the Desk, read by the middleware. */
    content?: import("./lib/content").Content;
  }
}

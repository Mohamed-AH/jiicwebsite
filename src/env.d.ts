/// <reference types="astro/client" />

declare namespace App {
  interface Locals {
    /** The signed-in Desk editor, set by the middleware on /desk pages. */
    editor?: import("./lib/desk/auth").Editor;
  }
}

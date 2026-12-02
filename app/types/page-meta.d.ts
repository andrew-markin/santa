declare module '#app' {
  interface PageMeta {
    // Who may open the page. A guest is sent to sign in over VK ID and comes back here.
    // The API protects the data; this only decides what is shown.
    access?: 'user'
  }
}

export {}

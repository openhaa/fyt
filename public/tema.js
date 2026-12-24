// Aplica a aparência salva antes de a tela aparecer, para o modo claro não piscar escuro.
// Fica em arquivo próprio porque a política de segurança da página não aceita script embutido.
(function () {
  try {
    var choice = localStorage.getItem("fyt-theme");
    if (choice === "light" || (choice === "system" && !matchMedia("(prefers-color-scheme: dark)").matches)) {
      document.documentElement.classList.remove("dark");
      document.querySelector('meta[name="theme-color"]').content = "#F4F1FB";
    }
  } catch (e) { /* sem armazenamento local, vale o modo escuro */ }
})();

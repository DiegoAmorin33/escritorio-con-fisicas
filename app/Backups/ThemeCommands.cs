using static PhysicsDesktop.Translations;

namespace PhysicsDesktop
{
    /// <summary>
    /// Saves and opens themes: the look of the desktop, to share it. The page writes them without private data
    /// and checks the ones it opens, because they come from strangers. This program only moves the text.
    /// </summary>
    sealed class ThemeCommands
    {
        // The page has the same limit (theme-format.js)
        const int MaxThemeBytes = 4000000;

        readonly PageLink page;
        readonly TextFileDialogs files;

        public ThemeCommands(PageLink page)
        {
            this.page = page;
            files = new TextFileDialogs(page, () => T("Tema del escritorio") + " (*.theme.json)|*.theme.json;*.json", MaxThemeBytes);
        }

        public void Register(PageMessageRouter router)
        {
            router.On("exportar-tema", m => page.RunOnWindow(() => Export(m.Text("d"))));
            router.On("importar-tema", m => page.RunOnWindow(Import));
        }

        void Export(string content)
        {
            files.Save(content, T("Mi tema") + ".theme.json", T("Tema guardado. Tus imágenes de fondo y texturas van dentro"));
        }

        void Import()
        {
            files.Open(content => page.Send(new { t = "tema", d = content }));
        }
    }
}

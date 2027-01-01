using System;
using System.IO;
using System.Windows.Forms;
using static PhysicsDesktop.Translations;

namespace PhysicsDesktop
{
    /// <summary>Asks where to save or open a text file. If it fails, the user is told why.</summary>
    sealed class TextFileDialogs
    {
        readonly PageLink page;
        readonly Func<string> filter;
        readonly int maxBytes;

        /// <summary>The filter is a function because the language can change while the program is open.</summary>
        public TextFileDialogs(PageLink page, Func<string> filter, int maxBytes)
        {
            this.page = page;
            this.filter = filter;
            this.maxBytes = maxBytes;
        }

        public void Save(string content, string suggestedName, string savedNotice)
        {
            WithErrorNotice(() =>
            {
                using (var owner = DialogOwner.Show())
                using (var dialog = new SaveFileDialog())
                {
                    dialog.Filter = filter();
                    dialog.FileName = suggestedName;
                    if (dialog.ShowDialog(owner) == DialogResult.OK)
                    {
                        File.WriteAllText(dialog.FileName, content);
                        page.ShowNotice(savedNotice);
                    }
                }
            });
        }

        /// <summary>Passes on the content of the chosen file, or does nothing if the user cancels.</summary>
        public void Open(Action<string> onContent)
        {
            WithErrorNotice(() =>
            {
                using (var owner = DialogOwner.Show())
                using (var dialog = new OpenFileDialog())
                {
                    dialog.Filter = filter();
                    if (dialog.ShowDialog(owner) != DialogResult.OK)
                    {
                        return;
                    }
                    if (new FileInfo(dialog.FileName).Length > maxBytes)
                    {
                        throw new IOException(T("el archivo es demasiado grande"));
                    }
                    onContent(File.ReadAllText(dialog.FileName));
                }
            });
        }

        void WithErrorNotice(Action action)
        {
            try
            {
                action();
            }
            catch (Exception ex)
            {
                page.ShowNotice(T("No se pudo: {0}", ex.Message));
            }
        }
    }
}

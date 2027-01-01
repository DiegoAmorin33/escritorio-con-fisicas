using System;
using System.Threading.Tasks;
using static PhysicsDesktop.Translations;

namespace PhysicsDesktop
{
    /// <summary>What the page asks for about backups. The page owns the content: this program only keeps it.</summary>
    sealed class BackupCommands
    {
        const int MaxImportBytes = 60000000;

        readonly PageLink page;
        readonly TextFileDialogs files;
        DateTime lastRequest;

        public BackupCommands(PageLink page)
        {
            this.page = page;
            files = new TextFileDialogs(page, () => T("Copia del escritorio") + " (*.json)|*.json", MaxImportBytes);
        }

        public void Register(PageMessageRouter router)
        {
            router.On("copia", m => Save(m.Text("d"), m.Flag("antes")));
            router.On("copias", m => page.Send(new { t = "copias", lista = BackupStore.ListForPage(), roto = m.Has("roto") }));
            router.On("volver", m => Restore(m.Text("id")));
            router.On("exportar", m => page.RunOnWindow(() => Export(m.Text("d"))));
            router.On("importar", m => page.RunOnWindow(() => files.Open(SendContent)));
        }

        /// <summary>Asks the page for its daily backup. It looks at most once an hour, and not just after opening.</summary>
        public void RequestIfDue()
        {
            var now = DateTime.UtcNow;
            if ((now - page.ReadySince).TotalMinutes < 5 || (now - lastRequest).TotalHours < 1)
            {
                return;
            }
            lastRequest = now;
            if (BackupStore.IsDue(isOpening: false))
            {
                page.Send(new { t = "copiar" });
            }
        }

        static void Save(string content, bool isBeforeChange)
        {
            Task.Run(() => BackupStore.Save(content, isBeforeChange));
        }

        void Restore(string id)
        {
            var content = BackupStore.Read(id);
            if (content != null)
            {
                SendContent(content);
            }
            else
            {
                page.ShowNotice(T("No se pudo leer esa copia"));
            }
        }

        void SendContent(string content)
        {
            page.Send(new { t = "copia", d = content });
        }

        void Export(string content)
        {
            files.Save(content, T("Mi escritorio") + " " + DateTime.Now.ToString("yyyy-MM-dd") + ".json", T("Copia guardada"));
        }
    }
}

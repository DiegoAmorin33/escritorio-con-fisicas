using System.Collections.Generic;
using System.IO;
using System.Linq;

namespace PhysicsDesktop
{
    /// <summary>The search box of the page: finds files inside the folders of the desktop.</summary>
    sealed class SearchCommands
    {
        const int MaxResults = 40;
        const int MaxMs = 1500;
        const int IconSize = 96;
        const int IconsPerBatch = 8;

        readonly PageLink page;
        readonly KnownFiles knownFiles;
        readonly BackgroundQueue queue;

        /// <summary>Id of the latest search. The previous ones stop when it changes, because the user is still typing.</summary>
        volatile int currentSearch;

        public SearchCommands(PageLink page, KnownFiles knownFiles, BackgroundQueue queue)
        {
            this.page = page;
            this.knownFiles = knownFiles;
            this.queue = queue;
        }

        public void Register(PageMessageRouter router)
        {
            router.On("buscar", m => Search(m.Number("id"), m.Text("q")));
        }

        void Search(int id, string query)
        {
            currentSearch = id;
            if (string.IsNullOrWhiteSpace(query))
            {
                return;
            }
            var roots = DesktopFolders.All();
            queue.Add(() =>
            {
                if (currentSearch != id)
                {
                    return;
                }
                var paths = FileSearch.Find(roots, query, MaxResults, MaxMs, () => IsOutdated(id));
                if (!IsOutdated(id))
                {
                    SendResults(id, paths);
                    SendIcons(id, paths);
                }
            });
        }

        bool IsOutdated(int id)
        {
            return currentSearch != id || page.IsClosing;
        }

        void SendResults(int id, List<string> paths)
        {
            var files = paths.Select(path => new
            {
                file = path,
                name = ShellFile.DisplayName(path),
                dir = Directory.Exists(path),
                en = Path.GetFileName(Path.GetDirectoryName(path))
            }).ToArray();
            page.RunOnWindow(() =>
            {
                knownFiles.AddFound(paths);
                page.Send(new { t = "buscado", id, files });
            });
        }

        void SendIcons(int id, List<string> paths)
        {
            for (int i = 0; i < paths.Count && !IsOutdated(id); i += IconsPerBatch)
            {
                var icons = paths.Skip(i).Take(IconsPerBatch).ToDictionary(path => path, path => FileIcon.ReadAsDataUrl(path, IconSize));
                page.RunOnWindow(() => page.Send(new { t = "buscado", id, icons }));
            }
        }
    }
}

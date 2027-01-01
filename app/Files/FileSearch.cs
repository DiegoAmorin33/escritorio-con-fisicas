using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Text;

namespace PhysicsDesktop
{
    /// <summary>Searches files by name inside the folders of the desktop.</summary>
    static class FileSearch
    {
        const FileAttributes HiddenOrSystem = FileAttributes.Hidden | FileAttributes.System;

        /// <summary>
        /// Goes level by level, from the outside in, so the closest results come first. It stops when it has enough results,
        /// when the time is over or when asked to.
        /// </summary>
        /// <param name="roots">What is directly in them is not returned, because the page already has it.</param>
        public static List<string> Find(string[] roots, string query, int maxResults, int maxMs, Func<bool> shouldStop)
        {
            var words = Simplify(query).Split(new[] { ' ' }, StringSplitOptions.RemoveEmptyEntries);
            var results = new List<string>();
            var elapsed = Stopwatch.StartNew();
            var pending = new Queue<string>(roots);
            int rootsLeft = roots.Length;
            while (pending.Count > 0 && results.Count < maxResults)
            {
                var folder = pending.Dequeue();
                bool isRoot = rootsLeft-- > 0;
                try
                {
                    foreach (var item in new DirectoryInfo(folder).EnumerateFileSystemInfos())
                    {
                        if (results.Count >= maxResults || elapsed.ElapsedMilliseconds > maxMs || shouldStop())
                        {
                            return results;
                        }
                        if ((item.Attributes & HiddenOrSystem) != 0)
                        {
                            continue;
                        }
                        if (!isRoot && ContainsAll(item.Name, words))
                        {
                            results.Add(item.FullName);
                        }
                        if (IsRealFolder(item.Attributes))
                        {
                            pending.Enqueue(item.FullName);
                        }
                    }
                }
                catch (Exception)
                {
                    // No permission, or it disappeared while reading
                }
            }
            return results;
        }

        /// <summary>Links to other folders are not followed, because they could go round in circles.</summary>
        static bool IsRealFolder(FileAttributes attributes)
        {
            return (attributes & FileAttributes.Directory) != 0 && (attributes & FileAttributes.ReparsePoint) == 0;
        }

        static bool ContainsAll(string name, string[] words)
        {
            var simpleName = Simplify(name);
            return words.All(word => simpleName.Contains(word));
        }

        /// <summary>Without accents or capitals, so that "camion" finds "Camión". Accents become separate characters, which are removed.</summary>
        static string Simplify(string text)
        {
            var withoutAccents = text.Normalize(NormalizationForm.FormD)
                .Where(c => CharUnicodeInfo.GetUnicodeCategory(c) != UnicodeCategory.NonSpacingMark);
            return new string(withoutAccents.ToArray()).ToLowerInvariant();
        }
    }
}

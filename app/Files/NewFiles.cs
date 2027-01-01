using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Security;
using System.Text;
using Microsoft.Win32;
using static PhysicsDesktop.Translations;

namespace PhysicsDesktop
{
    /// <summary>The "New" menu. The blank files come from the registry, which is also where the menu of Windows looks for them.</summary>
    static class NewFiles
    {
        static readonly NewFileType[] KnownTypes =
        {
            new NewFileType(".txt", "Bloc de notas", "Nuevo documento de texto"),
            new NewFileType(".docx", "Documento de Word", "Nuevo documento de Word"),
            new NewFileType(".xlsx", "Hoja de Excel", "Nueva hoja de Excel"),
            new NewFileType(".pptx", "Presentación de PowerPoint", "Nueva presentación"),
            new NewFileType(".rtf", "Texto con formato", "Nuevo texto con formato"),
            new NewFileType(".bmp", "Imagen de Paint", "Nueva imagen")
        };

        /// <summary>Only the types that Windows offers on this computer. Text files, always.</summary>
        public static IEnumerable<NewFileType> AvailableTypes()
        {
            return KnownTypes.Where(type => type.Extension == ".txt" || ReadBlankContent(type.Extension) != null).ToArray();
        }

        /// <summary>
        /// Creates a file of that type, or a folder if the extension is empty, with a free name: it never overwrites anything.
        /// Returns its path, or null if the type is unknown.
        /// </summary>
        public static string Create(string folder, string extension)
        {
            if (string.IsNullOrEmpty(extension))
            {
                var newFolder = PathCheck.FirstFree(folder, T("Nueva carpeta"), "");
                Directory.CreateDirectory(newFolder);
                return newFolder;
            }
            var type = KnownTypes.FirstOrDefault(t => t.Extension == extension);
            if (type == null)
            {
                return null;
            }
            var path = PathCheck.FirstFree(folder, T(type.DefaultName), extension);
            var content = ReadBlankContent(extension) ?? new byte[0];
            using (var file = new FileStream(path, FileMode.CreateNew))
            {
                file.Write(content, 0, content.Length);
            }
            return path;
        }

        /// <summary>What a new file of that type must contain, or null if Windows does not offer it.</summary>
        static byte[] ReadBlankContent(string extension)
        {
            try
            {
                using (var extensionKey = Registry.ClassesRoot.OpenSubKey(extension))
                {
                    return extensionKey == null ? null : FindBlankContent(extensionKey);
                }
            }
            catch (Exception ex) when (ex is IOException || ex is UnauthorizedAccessException || ex is SecurityException || ex is ArgumentException)
            {
                return null;
            }
        }

        /// <summary>The "ShellNew" key can be directly under the extension, or under the program that registered it.</summary>
        static byte[] FindBlankContent(RegistryKey extensionKey)
        {
            var keyNames = new[] { "ShellNew" }.Concat(extensionKey.GetSubKeyNames().Select(name => name + @"\ShellNew"));
            foreach (var keyName in keyNames)
            {
                using (var shellNewKey = extensionKey.OpenSubKey(keyName))
                {
                    var content = shellNewKey == null ? null : ReadShellNew(shellNewKey);
                    if (content != null)
                    {
                        return content;
                    }
                }
            }
            return null;
        }

        /// <summary>Windows accepts three forms: the name of a template file, the content itself, or a mark that says "empty file".</summary>
        static byte[] ReadShellNew(RegistryKey key)
        {
            if (key.GetValue("FileName") is string fileName && fileName != "")
            {
                var template = FindTemplate(fileName);
                if (template != null)
                {
                    return File.ReadAllBytes(template);
                }
            }
            switch (key.GetValue("Data"))
            {
                case byte[] bytes:
                    return bytes;
                case string text:
                    return Encoding.Default.GetBytes(text);
            }
            return key.GetValue("NullFile") != null ? new byte[0] : null;
        }

        static string FindTemplate(string fileName)
        {
            var windowsFolder = Environment.GetFolderPath(Environment.SpecialFolder.Windows);
            var places = new[]
            {
                fileName,
                Path.Combine(windowsFolder, "ShellNew", fileName),
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.CommonTemplates), fileName),
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Templates), fileName)
            };
            return places.FirstOrDefault(path => Path.IsPathRooted(path) && File.Exists(path));
        }
    }
}

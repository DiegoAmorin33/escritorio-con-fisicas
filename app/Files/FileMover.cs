using System;
using System.IO;
using static PhysicsDesktop.Translations;

namespace PhysicsDesktop
{
    /// <summary>Moves and renames files. It never replaces or deletes anything: if the name is taken, it does nothing.</summary>
    static class FileMover
    {
        /// <summary>Returns null if it went well, or the reason to show the user.</summary>
        public static string Move(string from, string to)
        {
            var name = Path.GetFileName(from);
            try
            {
                bool isFolder = Directory.Exists(from);
                var problem = FindProblem(from, to, isFolder);
                if (problem != null)
                {
                    return problem;
                }
                if (isFolder)
                {
                    MoveFolder(from, to);
                }
                else
                {
                    File.Move(from, to);
                }
                return null;
            }
            catch (UnauthorizedAccessException)
            {
                return T("Windows no deja mover “{0}”: puede ser un acceso compartido por todos los usuarios", name);
            }
            catch (Exception ex)
            {
                return T("No se pudo mover “{0}”: {1}", name, ex.Message);
            }
        }

        /// <summary>Changes the name, keeping the extension if Windows has it hidden. Returns null or the reason why not.</summary>
        /// <param name="beforeMoving">Called just before touching the disk, to let go of the folder if it is being watched.</param>
        public static string Rename(string path, string requestedName, Action beforeMoving, out string newPath)
        {
            newPath = null;
            var newName = FileNames.Clean(requestedName);
            if (!FileNames.IsValid(newName))
            {
                return T("Ese nombre no vale: no puede llevar {0}", "\\ / : * ? \" < > |");
            }
            if (!Directory.Exists(path))
            {
                newName = FileNames.RestoreHiddenExtension(newName, Path.GetFileName(path), ShellFile.DisplayName(path));
            }
            var target = Path.Combine(Path.GetDirectoryName(path), newName);
            bool isSamePath = string.Equals(target, path, StringComparison.OrdinalIgnoreCase);
            if (!isSamePath && PathCheck.IsTaken(target))
            {
                return T("Ya hay algo llamado “{0}”", newName);
            }
            beforeMoving();
            var error = Move(path, target);
            if (error == null)
            {
                newPath = target;
            }
            return error;
        }

        static void MoveFolder(string from, string to)
        {
            if (!OnlyChangesCapitals(from, to))
            {
                Directory.Move(from, to);
                return;
            }
            // .NET thinks that both paths are the same folder and refuses, so there is a step in between
            var temporary = from + "~" + Guid.NewGuid().ToString("N").Substring(0, 12);
            Directory.Move(from, temporary);
            try
            {
                Directory.Move(temporary, to);
            }
            catch (Exception)
            {
                Directory.Move(temporary, from);
                throw;
            }
        }

        /// <summary>For Windows "Photos" and "photos" are the same name, but the user can still want to change one into the other.</summary>
        static bool OnlyChangesCapitals(string from, string to)
        {
            return from != to && string.Equals(from, to, StringComparison.OrdinalIgnoreCase);
        }

        static string FindProblem(string from, string to, bool isFolder)
        {
            var name = Path.GetFileName(from);
            if (!isFolder && !File.Exists(from))
            {
                return T("“{0}” ya no está donde estaba", name);
            }
            if (from == to)
            {
                return T("“{0}” ya está ahí", name);
            }
            if (OnlyChangesCapitals(from, to))
            {
                return null;
            }
            if (PathCheck.IsTaken(to))
            {
                return T("Ya hay algo llamado “{0}” en ese sitio, así que no se movió", name);
            }
            if (!Directory.Exists(Path.GetDirectoryName(to)))
            {
                return T("Esa carpeta ya no existe");
            }
            if (isFolder && (to + "\\").StartsWith(from + "\\", StringComparison.OrdinalIgnoreCase))
            {
                return T("Una carpeta no se puede meter dentro de sí misma");
            }
            return null;
        }
    }
}

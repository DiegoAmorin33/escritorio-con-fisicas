using System;
using System.Drawing.Text;
using System.Linq;
using System.Threading.Tasks;

namespace PhysicsDesktop
{
    /// <summary>Tells the page which fonts this computer has.</summary>
    static class InstalledFonts
    {
        public static void Register(PageMessageRouter router, PageLink page)
        {
            router.On("letras", m => _ = Send(page));
        }

        /// <summary>Reading them can take a while, so it is done outside the thread of the window.</summary>
        static async Task Send(PageLink page)
        {
            string[] names;
            try
            {
                names = await Task.Run(ReadNames);
            }
            catch (Exception)
            {
                names = new string[0];
            }
            page.Send(new { t = "letras", lista = names });
        }

        static string[] ReadNames()
        {
            using (var fonts = new InstalledFontCollection())
            {
                return fonts.Families
                    .Select(family => family.Name)
                    .Where(name => name.Length > 0)
                    .Distinct()
                    .OrderBy(name => name, StringComparer.CurrentCultureIgnoreCase)
                    .ToArray();
            }
        }
    }
}

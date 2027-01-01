using System.Collections.Generic;
using System.Globalization;
using System.Text.Json;
using Xunit;

namespace PhysicsDesktop.Tests
{
    public class LanguageTests
    {
        [Theory]
        [InlineData("es-CL", "es")]
        [InlineData("pt-BR", "pt")]
        [InlineData("ja-JP", "en")] // Without translation
        public void Automatic_follows_the_language_of_Windows(string windowsCulture, string expected)
        {
            Assert.Equal(expected, LanguageChoice.Resolve("auto", new CultureInfo(windowsCulture)));
        }

        [Fact]
        public void The_chosen_language_wins_over_the_one_of_Windows()
        {
            Assert.Equal("fr", LanguageChoice.Resolve("fr", new CultureInfo("de-DE")));
        }

        [Theory]
        [InlineData("de", "de")]
        [InlineData("xx", "auto")]
        [InlineData(null, "auto")]
        public void Unknown_saved_languages_become_automatic(string saved, string expected)
        {
            Assert.Equal(expected, LanguageChoice.Normalize(saved));
        }

        [Fact]
        public void The_dictionary_is_read_from_the_script_of_the_page()
        {
            var json = DictionaryFile.ExtractJson("self.TEXTOS = {\n\"Salir\":\"Quit; now {0}\"\n};\n");
            var dictionary = JsonSerializer.Deserialize<Dictionary<string, string>>(json);
            Assert.Equal("Quit; now {0}", dictionary["Salir"]);
        }
    }
}

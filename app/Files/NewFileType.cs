namespace PhysicsDesktop
{
    /// <summary>A kind of file that can be created from the "New" menu.</summary>
    sealed class NewFileType
    {
        public readonly string Extension;

        /// <summary>Key of the text for the menu.</summary>
        public readonly string MenuName;

        /// <summary>Key of the name that a new file gets.</summary>
        public readonly string DefaultName;

        public NewFileType(string extension, string menuName, string defaultName)
        {
            Extension = extension;
            MenuName = menuName;
            DefaultName = defaultName;
        }
    }
}

using System;
using System.Collections.Generic;

namespace PhysicsDesktop
{
    /// <summary>Takes each message of the page to the method that handles it. Each class registers the messages it knows about.</summary>
    sealed class PageMessageRouter
    {
        readonly Dictionary<string, Action<PageMessage>> handlers = new Dictionary<string, Action<PageMessage>>();

        public void On(string messageType, Action<PageMessage> handler)
        {
            handlers.Add(messageType, handler);
        }

        /// <summary>Messages of an unknown type are ignored.</summary>
        public void Dispatch(PageMessage message)
        {
            if (message.Type != null && handlers.TryGetValue(message.Type, out var handler))
            {
                handler(message);
            }
        }
    }
}

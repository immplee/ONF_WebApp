self.goBack=async()=>{const [t]=await chrome.tabs.query({active:true});await chrome.tabs.goBack(t.id);return t.url};

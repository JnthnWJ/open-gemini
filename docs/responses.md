# Gemini request and response examples

Authentication cookies, authorization headers, session identifiers, and captured request bodies are omitted from these examples.

response 1:
curl 'https://gemini.google.com/_/BardChatUi/data/batchexecute?rpcids=ESY5D&source-path=%2Fapp&bl=boq_assistant-bard-web-server_20260114.01_p1&f.sid=[REDACTED]&hl=en&_reqid=4749885&rt=c' \
  -H 'accept: */*' \
  -H 'accept-language: en-US,en;q=0.9' \
  -H 'content-type: application/x-www-form-urlencoded;charset=UTF-8' \
  -b '[REDACTED_COOKIES]' \
  -H 'origin: https://gemini.google.com' \
  -H 'priority: u=1, i' \
  -H 'referer: https://gemini.google.com/' \
  -H 'sec-ch-ua: "Google Chrome";v="143", "Chromium";v="143", "Not A(Brand";v="24"' \
  -H 'sec-ch-ua-arch: "arm"' \
  -H 'sec-ch-ua-bitness: "64"' \
  -H 'sec-ch-ua-form-factors: "Desktop"' \
  -H 'sec-ch-ua-full-version: "143.0.7499.192"' \
  -H 'sec-ch-ua-full-version-list: "Google Chrome";v="143.0.7499.192", "Chromium";v="143.0.7499.192", "Not A(Brand";v="24.0.0.0"' \
  -H 'sec-ch-ua-mobile: ?0' \
  -H 'sec-ch-ua-model: ""' \
  -H 'sec-ch-ua-platform: "macOS"' \
  -H 'sec-ch-ua-platform-version: "26.0.1"' \
  -H 'sec-ch-ua-wow64: ?0' \
  -H 'sec-fetch-dest: empty' \
  -H 'sec-fetch-mode: cors' \
  -H 'sec-fetch-site: same-origin' \
  -H 'user-agent: Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36' \
  -H 'x-goog-ext-525001261-jspb: [REDACTED_AUTHENTICATION]' \
  -H 'x-goog-ext-73010989-jspb: [REDACTED_AUTHENTICATION]' \
  -H 'x-same-domain: 1' \
  --data-raw '[REDACTED_SESSION_REQUEST_BODY]'

  rpcids
ESY5D
source-path
/app
bl
boq_assistant-bard-web-server_20260114.01_p1
f.sid
8253762317387001967
hl
en
_reqid
4749885
rt
c
f.req
[[["ESY5D","[[[\"bard_activity_enabled\"]]]",null,"generic"]]]
at
APwZiao6RjR6OmKkCLI7k9HPiNCn:1768859484634

)]}'

131
[["wrb.fr","ESY5D","[[null,null,null,null,true]]",null,null,null,"generic"],["di",85],["af.httprm",84,"-7854985277228372156",36]]
25
[["e",4,null,null,167]]


response 2:

curl 'https://gemini.google.com/_/BardChatUi/data/batchexecute?rpcids=hNvQHb&source-path=%2Fapp%2F13d2e2d5933f3dba&bl=boq_assistant-bard-web-server_20260114.01_p1&f.sid=[REDACTED]&hl=en&_reqid=4849885&rt=c' \
  -H 'accept: */*' \
  -H 'accept-language: en-US,en;q=0.9' \
  -H 'content-type: application/x-www-form-urlencoded;charset=UTF-8' \
  -b '[REDACTED_COOKIES]' \
  -H 'origin: https://gemini.google.com' \
  -H 'priority: u=1, i' \
  -H 'referer: https://gemini.google.com/' \
  -H 'sec-ch-ua: "Google Chrome";v="143", "Chromium";v="143", "Not A(Brand";v="24"' \
  -H 'sec-ch-ua-arch: "arm"' \
  -H 'sec-ch-ua-bitness: "64"' \
  -H 'sec-ch-ua-form-factors: "Desktop"' \
  -H 'sec-ch-ua-full-version: "143.0.7499.192"' \
  -H 'sec-ch-ua-full-version-list: "Google Chrome";v="143.0.7499.192", "Chromium";v="143.0.7499.192", "Not A(Brand";v="24.0.0.0"' \
  -H 'sec-ch-ua-mobile: ?0' \
  -H 'sec-ch-ua-model: ""' \
  -H 'sec-ch-ua-platform: "macOS"' \
  -H 'sec-ch-ua-platform-version: "26.0.1"' \
  -H 'sec-ch-ua-wow64: ?0' \
  -H 'sec-fetch-dest: empty' \
  -H 'sec-fetch-mode: cors' \
  -H 'sec-fetch-site: same-origin' \
  -H 'user-agent: Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36' \
  -H 'x-goog-ext-525001261-jspb: [REDACTED_AUTHENTICATION]' \
  -H 'x-goog-ext-73010989-jspb: [REDACTED_AUTHENTICATION]' \
  -H 'x-same-domain: 1' \
  --data-raw '[REDACTED_SESSION_REQUEST_BODY]'

  )
]
}'

15168
[["wrb.fr","hNvQHb","[[[[\"c_13d2e2d5933f3dba\",\"r_9f35a348f55b90e4\"],null,[[\"Where do sponges come from, like the animal kind?\"],2,null,0,\"56fdd199312815e2\",0],[[[\"rc_a3b97e3fd47900d1\",[\"It might be surprising to think of them this way, but sponges are actually among the oldest and simplest animals on Earth. They don’t have brains, hearts, or muscles, but they have a fascinating \\\"origin story\\\" that stretches back over 600 million years.\\n\\nHere is a breakdown of where they come from, both evolutionarily and biologically.\\n\\n### 1. Evolutionary Origins: The First Animals\\nSponges belong to the phylum **Porifera** (which means \\\"pore-bearer\\\"). Most scientists believe they were the very first multicellular animals to evolve from single-celled organisms in the ancient Precambrian oceans. \\n* **The Ancestor:** They likely evolved from colonial protists called **choanoflagellates**, which look almost identical to the \\\"collar cells\\\" (choanocytes) that sponges use today to filter food.\\n* **Ancient Reefs:** For hundreds of millions of years, sponges were the primary \\\"engineers\\\" of the ocean, building massive reefs long before modern corals even existed.\\n\\n### 2. Biological Origins: How a New Sponge is Born\\nSponges \\\"come from\\\" other sponges through a few different reproductive methods. Since they can't move to find a mate,
they use some clever workarounds: \\n\\n***Sexual Reproduction(Spawning): **Most sponges are hermaphrodites(both male and female).They release\\\"clouds\\\" of sperm into the water. If a neighboring sponge filters that sperm out of the water, it fertilizes their internal eggs.\\n* **The Larval Stage:** Once fertilized, the sponge produces a tiny, swimming larva called a **parenchymella** or **amphiblastula**. This is the only time a sponge can actually \\\"travel.\\\" It drifts with the current for a few days before settling on a rock or the sea floor to grow into an adult.\\n* **Asexual Reproduction (Cloning):** * **Budding:** A small piece of the sponge grows and eventually breaks off to become a new, identical sponge.\\n    * **Fragmentation:** If a sponge is crushed or broken by a storm, the tiny pieces can often settle and grow into entirely new individuals.\\n\\n\\n\\n### 3. Geographical Origins: Where They Live\\nYou can find sponges in almost every corner of the world’s waters:\\n* **Marine Habitats:** They live everywhere from shallow tropical coral reefs to the freezing, dark depths of the abyss (over 5 miles deep).\\n* **Freshwater:** While 99% are marine, there are about 150 species that live in clean lakes and streams.\\n\\n---\\n\\n### Comparison of Sponge Types\\n| Type | Composition | Common Locations |\\n| :--- | :--- | :--- |\\n| **Demosponges** | Spongin (soft) or Silica | 90% of all sponges; everywhere |\\n| **Glass Sponges** | Silica (glass-like) | Deep, cold oceans |\\n| **Calcareous** | Calcium Carbonate | Shallow, tropical waters |\\n\\nIf you're curious about how these animals are harvested for household use, I can explain the process of how a \\\"live\\\" sponge becomes the bath sponge you see in stores. Would you like to know more about that?\\n\\n[Sponges: The First Animals](https://www.youtube.com/watch?v\\u003d35ZCZq8zUL0)\\nThis video explains how sponges were the very first animals to evolve and the unique ways they paved the way for all other animal life.\\n\\n\\nhttp://googleusercontent.com/youtube_content/0\\n\"],[null,null,null,null,[null,null,7]],null,null,null,true,null,[2],\"en\",null,null,[null,null,null,null,[[[\"http://googleusercontent.com/youtube_content/0\",null,null,null,null,null,[\"YouTube\",\"https://www.gstatic.com/images/branding/productlogos/youtube/v9/192px.svg\",null,\"youtube_tool\"]],null,null,null,[[[\"Sponges (Porifera): Origins #TheShapeOfLife - YouTube\",\"35ZCZq8zUL0\",\"https://www.youtube.com/watch?v\\u003d35ZCZq8zUL0\",\"The Shape Of Life\",null,[\"The ancient sponge appeared about 2.5 billion years ago—the first animal. Coming in many sizes and shapes, sponge bodies are a loose assemblage of cells held together by a special protein called collagen which is present in all animals.  In addition, sponges have microscopic crystalline spicules that act as a skeleton. Sponge cells carry out all the functions that organs carry out in higher animals and they communicate with each other, an ability all animal cells share. Sponges are the only animals that if broken down to the level of their cells, they can reassemble themselves. Sponges also use their pumping to reproduce: they pump sperm and eggs into the water. They were the first animals to reproduce sexually.\"],null,14114,null,\"PT14M3S\",\"2021-08-20\",[\"c_13d2e2d5933f3dba_video_0_35ZCZq8zUL0\"],\"https://i.ytimg.com/vi/35ZCZq8zUL0/sddefault.jpg\"]]]]],null,[2],[]],null,null,true,null,null,null,null,null,[false],null,null,null,true,null,null,[],null,[[\"c_13d2e2d5933f3dba_video_0_35ZCZq8zUL0\",\"cb8cf253-cb92-4782-a306-c563d98714cf\",\"Sponges (Porifera): Origins #TheShapeOfLife - YouTube\",null,\"http://googleusercontent.com/youtube_content/0\",[null,null,null,null,[[[\"http://googleusercontent.com/youtube_content/0\",null,null,null,null,null,[\"YouTube\",\"https://www.gstatic.com/images/branding/productlogos/youtube/v9/192px.svg\",null,\"youtube_tool\"]],null,null,null,[[[\"Sponges (Porifera): Origins #TheShapeOfLife - YouTube\",\"35ZCZq8zUL0\",\"https://www.youtube.com/watch?v\\u003d35ZCZq8zUL0\",\"The Shape Of Life\",null,[\"The ancient sponge appeared about 2.5 billion years ago—the first animal. Coming in many sizes and shapes, sponge bodies are a loose assemblage of cells held together by a special protein called collagen which is present in all animals.  In addition, sponges have microscopic crystalline spicules that act as a skeleton. Sponge cells carry out all the functions that organs carry out in higher animals and they communicate with each other, an ability all animal cells share. Sponges are the only animals that if broken down to the level of their cells, they can reassemble themselves. Sponges also use their pumping to reproduce: they pump sperm and eggs into the water. They were the first animals to reproduce sexually.\"],null,14114,null,\"PT14M3S\",\"2021-08-20\",[\"c_13d2e2d5933f3dba_video_0_35ZCZq8zUL0\"],\"https://i.ytimg.com/vi/35ZCZq8zUL0/sddefault.jpg\"]]]]],null,null,[]],null,[[1768857394,195441000],null,1,false,false],[[[null,null,null,null,null,null,null,[[],[[\"http://googleusercontent.com/youtube_content/0\",null,null,null,null,null,[\"YouTube\",\"https://www.gstatic.com/images/branding/productlogos/youtube/v9/192px.svg\",null,\"youtube_tool\"]],null,null,null,[[[\"Sponges (Porifera): Origins #TheShapeOfLife - YouTube\",\"35ZCZq8zUL0\",\"https://www.youtube.com/watch?v\\u003d35ZCZq8zUL0\",\"The Shape Of Life\",null,[\"The ancient sponge appeared about 2.5 billion years ago—the first animal. Coming in many sizes and shapes, sponge bodies are a loose assemblage of cells held together by a special protein called collagen which is present in all animals.  In addition, sponges have microscopic crystalline spicules that act as a skeleton. Sponge cells carry out all the functions that organs carry out in higher animals and they communicate with each other, an ability all animal cells share. Sponges are the only animals that if broken down to the level of their cells, they can reassemble themselves. Sponges also use their pumping to reproduce: they pump sperm and eggs into the water. They were the first animals to reproduce sexually.\"],null,14114,null,\"PT14M3S\",\"2021-08-20\",[\"c_13d2e2d5933f3dba_video_0_35ZCZq8zUL0\"],\"https://i.ytimg.com/vi/35ZCZq8zUL0/sddefault.jpg\"]]]]]]]],\"video_0\",13,null,false]],null,null,null,null,null,null,[[\"\"],[[[\"\"],\"\",\"Google Search\",\"https://www.gstatic.com/images/branding/productlogos/googleg/v6/192px.svg\",[]]]]]],[[\"how do sea sponges reproduce and where do they come from\",1],[\"origin and evolution of sponges Porifera\",1],[\"where do sponges live and their natural habitat\",1],[\"sea sponge life cycle and larval stage\",1],[\"How do sea sponges reproduce?\",4],[\"Where do sea sponges come from?\",4],[\"What is the origin of sponges?\",4],[\"Where does the name Porifera originate?\",4],[\"Where are natural sponges from?\",4],[\"What do sponges need to live?\",4],[\"What is the larval stage of the spongilla?\",4],[\"What is the life cycle of a sea sponge?\",4]],null,\"rc_a3b97e3fd47900d1\",null,null,null,null,\"US\",true,false,null,[[[[null,[null,0,\"It might be surprising to think of them this way, but sponges are actually among the oldest and simplest animals on Earth. They don’t have brains, hearts, or muscles, but they have a fascinating \\\"origin story\\\" that stretches back over 600 million years.\"]],[null,[null,0,\"Here is a breakdown of where they come from, both evolutionarily and biologically.\"]],[null,[null,3,\"1. Evolutionary Origins: The First Animals\"]],[null,[null,0,\"Sponges belong to the phylum Porifera (which means \\\"pore-bearer\\\"). Most scientists believe they were the very first multicellular animals to evolve from single-celled organisms in the ancient Precambrian oceans.\",[[29,37,[[null,null,null,null,2]]]]]],[null,null,null,null,null,null,null,null,null,null,null,[[[[[null,[null,0,\"The Ancestor: They likely evolved from colonial protists called choanoflagellates, which look almost identical to the \\\"collar cells\\\" (choanocytes) that sponges use today to filter food.\",[[0,13,[[null,null,null,null,2]]],[64,81,[[null,null,null,null,2]]]]]]]],[[[null,[null,0,\"Ancient Reefs: For hundreds of millions of years, sponges were the primary \\\"engineers\\\" of the ocean, building massive reefs long before modern corals even existed.\",[[0,14,[[null,null,null,null,2]]]]]]]]]]],[null,[null,3,\"2. Biological Origins: How a New Sponge is Born\"]],[null,[null,0,\"Sponges \\\"come from\\\" other sponges through a few different reproductive methods. Since they can't move to find a mate, they use some clever workarounds:\"]],[null,null,null,null,null,null,null,null,null,null,null,[[[[[null,[null,0,\"Sexual Reproduction (Spawning): Most sponges are hermaphrodites (both male and female). They release \\\"clouds\\\" of sperm into the water. If a neighboring sponge filters that sperm out of the water, it fertilizes their internal eggs.\",[[0,31,[[null,null,null,null,2]]]]]]]],[[[null,[null,0,\"The Larval Stage: Once fertilized, the sponge produces a tiny, swimming larva called a parenchymella or amphiblastula. This is the only time a sponge can actually \\\"travel.\\\" It drifts with the current for a few days before settling on a rock or the sea floor to grow into an adult.\",[[0,17,[[null,null,null,null,2]]],[87,100,[[null,null,null,null,2]]],[104,117,[[null,null,null,null,2]]]]]]]],[[[null,[null,0,\"Asexual Reproduction (Cloning): * Budding: A small piece of the sponge grows and eventually breaks off to become a new, identical sponge.\",[[0,31,[[null,null,null,null,2]]],[34,42,[[null,null,null,null,2]]]]]],[null,null,null,null,null,null,null,null,null,null,null,[[[[[null,[null,0,\"Fragmentation: If a sponge is crushed or broken by a storm, the tiny pieces can often settle and grow into entirely new individuals.\",[[0,14,[[null,null,null,null,2]]]]]]]]]]]]]]]],[null,[null,3,\"3. Geographical Origins: Where They Live\"]],[null,[null,0,\"You can find sponges in almost every corner of the world’s waters:\"]],[null,null,null,null,null,null,null,null,null,null,null,[[[[[null,[null,0,\"Marine Habitats: They live everywhere from shallow tropical coral reefs to the freezing, dark depths of the abyss (over 5 miles deep).\",[[0,16,[[null,null,null,null,2]]]]]]]],[[[null,[null,0,\"Freshwater: While 99% are marine, there are about 150 species that live in clean lakes and streams.\",[[0,11,[[null,null,null,null,2]]]]]]]]]]],[null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,[]],[null,[null,3,\"Comparison of Sponge Types\"]],[null,null,null,null,null,null,null,null,null,null,[[[[[null,[null,0,\"Type\"]],[null,[null,0,\"Composition\"]],[null,[null,0,\"Common Locations\"]]],[[[[null,[null,0,\"Type\"]]]],[[[null,[null,0,\"Composition\"]]]],[[[null,[null,0,\"Common Locations\"]]]]]],[[[null,[null,0,\"Demosponges\",[[0,11,[[null,null,null,null,2]]]]]],[null,[null,0,\"Spongin (soft) or Silica\"]],[null,[null,0,\"90% of all sponges; everywhere\"]]],[[[[null,[null,0,\"Demosponges\",[[0,11,[[null,null,null,null,2]]]]]]]],[[[null,[null,0,\"Spongin (soft) or Silica\"]]]],[[[null,[null,0,\"90% of all sponges; everywhere\"]]]]]],[[[null,[null,0,\"Glass Sponges\",[[0,13,[[null,null,null,null,2]]]]]],[null,[null,0,\"Silica (glass-like)\"]],[null,[null,0,\"Deep, cold oceans\"]]],[[[[null,[null,0,\"Glass Sponges\",[[0,13,[[null,null,null,null,2]]]]]]]],[[[null,[null,0,\"Silica (glass-like)\"]]]],[[[null,[null,0,\"Deep, cold oceans\"]]]]]],[[[null,[null,0,\"Calcareous\",[[0,10,[[null,null,null,null,2]]]]]],[null,[null,0,\"Calcium Carbonate\"]],[null,[null,0,\"Shallow, tropical waters\"]]],[[[[null,[null,0,\"Calcareous\",[[0,10,[[null,null,null,null,2]]]]]]]],[[[null,[null,0,\"Calcium Carbonate\"]]]],[[[null,[null,0,\"Shallow, tropical waters\"]]]]]]],true]],[null,[null,0,\"If you're curious about how these animals are harvested for household use, I can explain the process of how a \\\"live\\\" sponge becomes the bath sponge you see in stores. Would you like to know more about that?\"]],[null,[null,0,\"Sponges: The First Animals\\nThis video explains how sponges were the very first animals to evolve and the unique ways they paved the way for all other animal life.\",[[0,26,[null,[\"https://www.youtube.com/watch?v\\u003d35ZCZq8zUL0\"]]]]]],[null,null,null,null,null,null,null,[[],[[\"http://googleusercontent.com/youtube_content/0\",null,null,null,null,null,[\"YouTube\",\"https://www.gstatic.com/images/branding/productlogos/youtube/v9/192px.svg\",null,\"youtube_tool\"]],null,null,null,[[[\"Sponges (Porifera): Origins #TheShapeOfLife - YouTube\",\"35ZCZq8zUL0\",\"https://www.youtube.com/watch?v\\u003d35ZCZq8zUL0\",\"The Shape Of Life\",null,[\"The ancient sponge appeared about 2.5 billion years ago—the first animal. Coming in many sizes and shapes, sponge bodies are a loose assemblage of cells held together by a special protein called collagen which is present in all animals.  In addition, sponges have microscopic crystalline spicules that act as a skeleton. Sponge cells carry out all the functions that organs carry out in higher animals and they communicate with each other, an ability all animal cells share. Sponges are the only animals that if broken down to the level of their cells, they can reassemble themselves. Sponges also use their pumping to reproduce: they pump sperm and eggs into the water. They were the first animals to reproduce sexually.\"],null,14114,null,\"PT14M3S\",\"2021-08-20\",[\"c_13d2e2d5933f3dba_video_0_35ZCZq8zUL0\"],\"https://i.ytimg.com/vi/35ZCZq8zUL0/sddefault.jpg\"]]]]]]]]],null,\"56fdd199312815e2\"],[1768857385,854799000]]],null,null,[[[]]]]",
null,
null,
null,
"generic"
]
]56[
    [
        "di",
        248
    ],
    [
        "af.httprm",
        248,
        "-35407465017292105",
        36
    ]
]27[
    [
        "e",
        4,
        null,
        null,
        15286
    ]
]

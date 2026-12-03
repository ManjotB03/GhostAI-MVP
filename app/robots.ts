import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
    return {
        rules: {
            userAgent: "*",
            allow: "/",
            // Signed-in app pages and APIs: nothing useful for search results.
            disallow: ["/api/", "/ghost", "/applications", "/success", "/save-job"],
        },
        sitemap: "https://www.ghostaicorp.com/sitemap.xml",
    };
}

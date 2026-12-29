import { prisma } from "@/lib/prisma";

export type AboutSlide = {
    id: string;
    src: string;
    alt: string;
    caption?: string;
};

export const ABOUT_SLIDES_SETTING_KEY = "about_slideshow_slides";

export const DEFAULT_ABOUT_SLIDES: AboutSlide[] = [
    {
        id: "default-about-1",
        src: "/about/event-1.jpg",
        alt: "AKITDA Ernakulam office bearers lighting the lamp at the Annual General Body",
        caption: "19th Annual General Body & Exhibition",
    },
    {
        id: "default-about-2",
        src: "/about/event-2.jpg",
        alt: "19th Annual General Body & Exhibition hall with members and stage",
        caption: "19th Annual General Body & Exhibition",
    },
    {
        id: "default-about-3",
        src: "/about/event-3.jpg",
        alt: "Members attending the AKITDA Annual General Body & Exhibition",
        caption: "19th Annual General Body & Exhibition",
    },
];

export function normalizeAboutSlideSrc(src: string): string {
    if (src.startsWith("/uploads/about/")) {
        return `/api${src}`;
    }
    return src;
}

export async function getAboutSlides(): Promise<AboutSlide[]> {
    try {
        const setting = await prisma.setting.findUnique({
            where: { key: ABOUT_SLIDES_SETTING_KEY },
        });
        if (!setting || !setting.value) {
            return DEFAULT_ABOUT_SLIDES;
        }
        const parsed = JSON.parse(setting.value);
        if (Array.isArray(parsed) && parsed.length > 0) {
            return parsed.map((slide: AboutSlide) => ({
                ...slide,
                src: typeof slide.src === "string" ? normalizeAboutSlideSrc(slide.src) : slide.src,
            }));
        }
        return DEFAULT_ABOUT_SLIDES;
    } catch (error) {
        console.error("Failed to load about slideshow slides:", error);
        return DEFAULT_ABOUT_SLIDES;
    }
}

export async function saveAboutSlides(slides: AboutSlide[]): Promise<AboutSlide[]> {
    await prisma.setting.upsert({
        where: { key: ABOUT_SLIDES_SETTING_KEY },
        update: { value: JSON.stringify(slides) },
        create: { key: ABOUT_SLIDES_SETTING_KEY, value: JSON.stringify(slides) },
    });
    return slides;
}

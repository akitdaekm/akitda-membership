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
        id: "agm20-1",
        src: "/about/agm20-1.jpg",
        alt: "Registration Desk at AKITDA 20th Annual General Body & IT Exhibition",
        caption: "20th Annual General Body & IT Exhibition",
    },
    {
        id: "agm20-2",
        src: "/about/agm20-2.jpg",
        alt: "Exhibition booths and members interacting at AKITDA 20th AGM & IT Expo",
        caption: "20th Annual General Body & IT Exhibition",
    },
    {
        id: "agm20-3",
        src: "/about/agm20-3.jpg",
        alt: "AKITDA members and office bearers at the 20th Annual General Body",
        caption: "20th Annual General Body & IT Exhibition",
    },
    {
        id: "agm20-4",
        src: "/about/agm20-4.jpg",
        alt: "IT Exhibition stalls and visitors at Gokulam Park, Kochi",
        caption: "20th Annual General Body & IT Exhibition",
    },
    {
        id: "agm20-5",
        src: "/about/agm20-5.jpg",
        alt: "AKITDA members and guests gathered at the exhibition hall",
        caption: "20th Annual General Body & IT Exhibition",
    },
    {
        id: "agm20-6",
        src: "/about/agm20-6.jpg",
        alt: "Members seated for the 20th Annual General Body meeting",
        caption: "20th Annual General Body & IT Exhibition",
    },
    {
        id: "agm20-7",
        src: "/about/agm20-7.jpg",
        alt: "Full auditorium of IT dealers at AKITDA 20th Annual General Body",
        caption: "20th Annual General Body & IT Exhibition",
    },
    {
        id: "agm20-8",
        src: "/about/agm20-8.jpg",
        alt: "Honouring Kochi Mayor Adv. Minimol V K at AKITDA 20th Annual General Body",
        caption: "20th Annual General Body & IT Exhibition",
    },
    {
        id: "agm20-9",
        src: "/about/agm20-9.jpg",
        alt: "Memento presentation to sponsor on stage at AKITDA 20th AGM",
        caption: "20th Annual General Body & IT Exhibition",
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

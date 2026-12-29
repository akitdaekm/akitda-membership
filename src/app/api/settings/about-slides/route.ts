import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getAuthedAdmin } from "@/lib/admin-auth";
import { saveUploadedFile } from "@/lib/upload";
import {
    AboutSlide,
    DEFAULT_ABOUT_SLIDES,
    getAboutSlides,
    saveAboutSlides,
} from "@/lib/about-slides";

export async function GET() {
    const slides = await getAboutSlides();
    return NextResponse.json({ slides });
}

export async function POST(request: Request) {
    try {
        const admin = await getAuthedAdmin(request);
        if (!admin) {
            return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
        }
        if (admin.role !== "SUPER_ADMIN") {
            return NextResponse.json(
                { message: "Only Super Admin can update homepage slideshow photos." },
                { status: 403 }
            );
        }

        const formData = await request.formData();
        const files = formData.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);
        const singleFile = formData.get("file");
        if (singleFile instanceof File && singleFile.size > 0 && files.length === 0) {
            files.push(singleFile);
        }

        if (files.length === 0) {
            return NextResponse.json({ message: "Please select at least one photo file." }, { status: 400 });
        }

        const captionInput = (formData.get("caption") as string | null)?.trim() || "";
        const altInput = (formData.get("alt") as string | null)?.trim() || "";

        const currentSlides = await getAboutSlides();
        const newSlides: AboutSlide[] = [];

        for (let i = 0; i < files.length; i++) {
            const file = files[i];
            const url = await saveUploadedFile(file, "uploads/about", "about");
            newSlides.push({
                id: `about-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 7)}`,
                src: url,
                alt: altInput || captionInput || "AKITDA Ernakulam Event Photo",
                caption: captionInput,
            });
        }

        const updated = await saveAboutSlides([...currentSlides, ...newSlides]);
        revalidatePath("/");

        return NextResponse.json({
            message: `${newSlides.length} photo(s) added to homepage slideshow.`,
            slides: updated,
        });
    } catch (error: any) {
        console.error("POST about-slides error:", error);
        return NextResponse.json(
            { message: error?.message || "Failed to upload slideshow photo(s)." },
            { status: 500 }
        );
    }
}

export async function PUT(request: Request) {
    try {
        const admin = await getAuthedAdmin(request);
        if (!admin) {
            return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
        }
        if (admin.role !== "SUPER_ADMIN") {
            return NextResponse.json(
                { message: "Only Super Admin can update homepage slideshow photos." },
                { status: 403 }
            );
        }

        const body = await request.json();

        if (body?.reset === true) {
            const updated = await saveAboutSlides(DEFAULT_ABOUT_SLIDES);
            revalidatePath("/");
            return NextResponse.json({
                message: "Restored default slideshow photos.",
                slides: updated,
            });
        }

        if (!Array.isArray(body?.slides)) {
            return NextResponse.json({ message: "Invalid slides payload." }, { status: 400 });
        }

        const sanitized: AboutSlide[] = body.slides
            .filter((s: any) => s && typeof s.src === "string" && s.src.trim().length > 0)
            .map((s: any, idx: number) => ({
                id: typeof s.id === "string" && s.id ? s.id : `about-${Date.now()}-${idx}`,
                src: s.src.trim(),
                alt: typeof s.alt === "string" && s.alt.trim() ? s.alt.trim() : "AKITDA Ernakulam Event Photo",
                caption: typeof s.caption === "string" ? s.caption.trim() : "",
            }));

        const updated = await saveAboutSlides(sanitized);
        revalidatePath("/");

        return NextResponse.json({
            message: "Slideshow updated.",
            slides: updated,
        });
    } catch (error: any) {
        console.error("PUT about-slides error:", error);
        return NextResponse.json(
            { message: error?.message || "Failed to update slideshow." },
            { status: 500 }
        );
    }
}

export async function DELETE(request: Request) {
    try {
        const admin = await getAuthedAdmin(request);
        if (!admin) {
            return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
        }
        if (admin.role !== "SUPER_ADMIN") {
            return NextResponse.json(
                { message: "Only Super Admin can delete homepage slideshow photos." },
                { status: 403 }
            );
        }

        const { searchParams } = new URL(request.url);
        const id = searchParams.get("id");
        if (!id) {
            return NextResponse.json({ message: "Slide ID is required." }, { status: 400 });
        }

        const currentSlides = await getAboutSlides();
        const filtered = currentSlides.filter((s) => s.id !== id);
        if (filtered.length === 0) {
            return NextResponse.json(
                { message: "At least one photo must remain in the slideshow. Upload a new photo before deleting the last one." },
                { status: 400 }
            );
        }

        const updated = await saveAboutSlides(filtered);
        revalidatePath("/");

        return NextResponse.json({
            message: "Photo removed from slideshow.",
            slides: updated,
        });
    } catch (error: any) {
        console.error("DELETE about-slides error:", error);
        return NextResponse.json(
            { message: error?.message || "Failed to delete slide." },
            { status: 500 }
        );
    }
}

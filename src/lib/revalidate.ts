import "server-only";
import { revalidatePath } from "next/cache";

/**
 * Called after anything that changes what the public can see (publish,
 * unpublish, consent change, admin flag, account deletion). Invalidates the
 * directory, every profile page under it (incl. OG images), the Markdown
 * routes, the sitemap and both llms files.
 */
export function revalidatePublic() {
  revalidatePath("/", "layout");
  revalidatePath("/students", "layout");
  revalidatePath("/md/students/[slug]", "page");
  revalidatePath("/sitemap.xml");
  revalidatePath("/llms.txt");
  revalidatePath("/llms-full.txt");
}

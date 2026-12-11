"use client";

import { SessionProvider as NextAuthSessionProvider, signOut } from "next-auth/react";
import { useRouter } from "next/navigation";
import { ReactNode, useEffect } from "react";

export default function SessionProvider({
    children,
}: {
    children: ReactNode;
}) {
    const router = useRouter();

    useEffect(() => {
        const handleUnauthorized = () => {
            void signOut({ redirect: false }).then(() => {
                router.replace("/login");
                router.refresh();
            });
        };

        window.addEventListener("joblens:unauthorized", handleUnauthorized);
        return () => {
            window.removeEventListener("joblens:unauthorized", handleUnauthorized);
        };
    }, [router]);

    return (
        <NextAuthSessionProvider>
            {children}
        </NextAuthSessionProvider>
    );
}

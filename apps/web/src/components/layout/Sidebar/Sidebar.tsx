"use client";

import Link from "next/link";
import Button from "@/components/ui/Button/Button";
import NavList from "@/components/layout/NavList/NavList";
import classes from "./Sidebar.module.scss";
import { LogOut, X } from "lucide-react";
import clsx from "clsx";
import { useSidebar } from "@/components/layout/SidebarContext";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getCurrentUser, logoutUser, userKeys } from "@/lib/auth";

export default function Sidebar() {
    const { isOpen, close } = useSidebar();
    const router = useRouter();

    const queryClient = useQueryClient();
    const { data: currentUser } = useQuery({ queryKey: userKeys.me, queryFn: getCurrentUser, staleTime: Infinity });

    const mutation = useMutation({
        mutationFn: logoutUser,
        onSuccess: () => {
            // Чистим кэш, иначе следующий вошедший без перезагрузки страницы увидит данные прошлого пользователя
            queryClient.clear();
            router.push("/login");
        },
    });
    function handleLogout() {
        mutation.mutate();
    }
    return (
        <>
            <aside className={clsx(classes.sidebar, isOpen && classes["sidebar--open"])}>
                <div className={classes["sidebar__nav-menu"]}>
                    <Link href={"/workspaces"} className={classes["top-logo"]}>
                        <span className={classes["top-logo__logo-img"]}>K</span>
                        <span className={classes["top-logo__name"]}>Kanban</span>
                    </Link>
                    <NavList />
                </div>
                <div className={classes["user-block"]}>
                    <div className={classes["user-block__container"]}>
                        <hr className={classes["user-block__line"]} />
                        <span className={classes["user-block__photo"]}>
                            {currentUser?.username.charAt(0).toUpperCase()}
                        </span>
                        <div className={classes["user-block__user-info"]}>
                            <p className={classes["user-block__full-name"]}>{currentUser?.username}</p>
                            <p className={classes["user-block__role"]}>
                                {currentUser && `${currentUser.firstName} ${currentUser.lastName}`}
                            </p>
                        </div>
                    </div>
                    <Button
                        type={"button"}
                        className={classes["user-block__button-exit"]}
                        variant={"secondary"}
                        onClick={handleLogout}
                        disabled={mutation.isPending}
                        aria-label="Log out"
                    >
                        <LogOut size={16} />
                    </Button>
                </div>
            </aside>
            {isOpen && <div className={classes.overlay} onClick={close} />}
            {isOpen && (
                <button type="button" className={classes["sidebar__close"]} onClick={close} aria-label="Close menu">
                    <X size={20} />
                </button>
            )}
        </>
    );
}

import Link from "next/link";
import classes from "./Breadcrumbs.module.scss";

export interface BreadcrumbItem {
    label: string;
    href?: string; // у последнего пункта (текущая страница) ссылки нет
}

interface BreadcrumbsProps {
    items: BreadcrumbItem[];
}

export default function Breadcrumbs({ items }: BreadcrumbsProps) {
    return (
        <nav aria-label="Breadcrumb" className={classes["breadcrumbs"]}>
            <ol className={classes["breadcrumbs__list"]}>
                {items.map((item, index) => {
                    const isLast = index === items.length - 1;

                    return (
                        <li key={item.href ?? item.label} className={classes["breadcrumbs__item"]}>
                            {isLast || !item.href ? (
                                <span
                                    className={classes["breadcrumbs__current"]}
                                    aria-current={isLast ? "page" : undefined}
                                >
                                    {item.label}
                                </span>
                            ) : (
                                <Link href={item.href} className={classes["breadcrumbs__link"]}>
                                    {item.label}
                                </Link>
                            )}
                        </li>
                    );
                })}
            </ol>
        </nav>
    );
}

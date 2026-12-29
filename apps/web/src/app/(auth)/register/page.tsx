"use client";
import InputLabel from "@/components/ui/InputLabel/InputLabel";
import Button from "@/components/ui/Button/Button";
import Link from "next/link";
import classes from "../auth-form.module.scss";
import { useRouter } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import { registerUser } from "@/lib/auth";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { registerFormSchema } from "@/lib/register-form.schema";
import PasswordField from "@/components/ui/PasswordField/PasswordField";

export default function RegisterPage() {
    const router = useRouter();

    const {
        register,
        handleSubmit,
        resetField,
        formState: { errors },
        setFocus,
    } = useForm({ resolver: zodResolver(registerFormSchema) });

    const mutation = useMutation({
        mutationFn: registerUser,
        onSuccess: () => {
            router.push("/login");
        },
        onError: () => {
            resetField("password");
            resetField("confirmPassword");
            setFocus("password");
        },
    });

    return (
        <div className={classes.container}>
            <div className={classes.page}>
                <h1 className={classes["page__h1"]}>create account</h1>
                <p className={classes["page__greeting"]}>Get started with your free account today.</p>
                <form
                    className={classes["page__form"]}
                    onSubmit={handleSubmit(data => {
                        const { confirmPassword, ...payload } = data;
                        mutation.mutate(payload);
                    })}
                >
                    <InputLabel
                        type={"email"}
                        id={"email"}
                        placeholder={"user@example.com"}
                        labelClassName={classes["page__input-text--label"]}
                        className={classes["page__input-text"]}
                        {...register("email")}
                    >
                        Email address
                    </InputLabel>
                    {errors.email && <p className={classes.error}>{errors.email.message}</p>}
                    {mutation.isError && <p className={classes.error}>{mutation.error.message}</p>}

                    <InputLabel
                        type={"text"}
                        id={"first-name"}
                        placeholder={"John"}
                        labelClassName={classes["page__input-text--label"]}
                        className={classes["page__input-text"]}
                        {...register("firstName")}
                    >
                        First Name
                    </InputLabel>
                    {errors.firstName && <p className={classes.error}>{errors.firstName.message}</p>}
                    <InputLabel
                        type={"text"}
                        id={"last-name"}
                        placeholder={"Doe"}
                        labelClassName={classes["page__input-text--label"]}
                        className={classes["page__input-text"]}
                        {...register("lastName")}
                    >
                        Last Name
                    </InputLabel>
                    {errors.lastName && <p className={classes.error}>{errors.lastName.message}</p>}
                    <InputLabel
                        type={"text"}
                        id={"username"}
                        placeholder={"John Doe"}
                        labelClassName={classes["page__input-text--label"]}
                        className={classes["page__input-text"]}
                        {...register("username")}
                    >
                        Username
                    </InputLabel>
                    {errors.username && <p className={classes.error}>{errors.username.message}</p>}
                    <PasswordField
                        id={"password"}
                        placeholder={"********"}
                        labelClassName={classes["page__input-text--label"]}
                        className={classes["page__input-text"]}
                        {...register("password")}
                    >
                        Password
                    </PasswordField>
                    {errors.password && <p className={classes.error}>{errors.password.message}</p>}
                    <PasswordField
                        id={"confirm-password"}
                        placeholder={"********"}
                        labelClassName={classes["page__input-text--label"]}
                        className={classes["page__input-text"]}
                        {...register("confirmPassword")}
                    >
                        Confirm password
                    </PasswordField>
                    {errors.confirmPassword && <p className={classes.error}>{errors.confirmPassword.message}</p>}
                    <InputLabel
                        type={"checkbox"}
                        id={"privacy-policy"}
                        name={"privacy-policy"}
                        variant={"checkbox"}
                        className={classes["page__input-checkbox"]}
                        labelClassName={classes["page__input-checkbox--label-privacy"]}
                        required
                    >
                        {/*I agree to the <Link href={""}>Terms</Link> and <Link href={""}>Privacy Policy</Link>*/}I
                        agree to the <b>Terms</b> and <b>Privacy Policy</b>
                    </InputLabel>
                    <Button type={"submit"} disabled={mutation.isPending}>
                        Create Account
                    </Button>
                    <p className={classes["page__auth-switch"]}>
                        Already have an account? <Link href={"/login"}>Login</Link>
                    </p>
                </form>
            </div>
        </div>
    );
}

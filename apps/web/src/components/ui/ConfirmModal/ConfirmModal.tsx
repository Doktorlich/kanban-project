import Modal from "@/components/ui/Modal/Modal";
import Button from "@/components/ui/Button/Button";
import classes from "@/components/ui/Modal/ModalForm.module.scss";

interface ConfirmModalProps {
    title: string;
    message: string;
    onConfirm: () => void;
    onClose: () => void;
    isPending?: boolean;
    errorMessage?: string;
}

export default function ConfirmModal({
    title,
    message,
    onConfirm,
    onClose,
    isPending,
    errorMessage,
}: ConfirmModalProps) {
    return (
        <Modal onClose={onClose} size="sm">
            <div className={classes.form}>
                <h3 className={classes["form__title"]}>{title}</h3>
                <p className={classes["form__message"]}>{message}</p>
                {errorMessage && <p className={classes["form__error"]}>{errorMessage}</p>}
                <div className={classes["form__button-list"]}>
                    <Button type={"button"} variant={"danger"} onClick={onConfirm} disabled={isPending}>
                        {isPending ? "Deleting..." : "Delete"}
                    </Button>
                    <Button type={"button"} variant={"secondary"} onClick={onClose} disabled={isPending}>
                        Cancel
                    </Button>
                </div>
            </div>
        </Modal>
    );
}

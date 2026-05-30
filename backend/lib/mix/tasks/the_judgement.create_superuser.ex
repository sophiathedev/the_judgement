defmodule Mix.Tasks.TheJudgement.CreateSuperuser do
  @moduledoc """
  Tạo superuser tương tác.

      mix the_judgement.create_superuser

  Sẽ hỏi username, email và password (password ẩn khi gõ — chỉ hoạt động trong
  terminal interactive, không hỗ trợ pipe).
  """
  use Mix.Task

  alias TheJudgement.Repo
  alias TheJudgement.Accounts
  alias TheJudgement.Accounts.User

  @shortdoc "Tạo superuser tương tác (username, email, password ẩn)"

  @impl Mix.Task
  def run(_args) do
    Mix.Task.run("app.start")

    Mix.shell().info("=== Tạo superuser cho The Judgement ===")

    username = prompt_required("Username")
    email = prompt_required("Email")
    password = prompt_password("Password (sẽ ẩn khi gõ)")
    confirm = prompt_password("Nhập lại password")

    if password != confirm do
      Mix.raise("Password không khớp.")
    end

    attrs = %{
      "username" => username,
      "email" => email,
      "password" => password,
      "password_confirmation" => password
    }

    case create(attrs) do
      {:ok, user} ->
        Mix.shell().info(
          "✓ Đã tạo superuser: #{user.username} <#{user.email}> (id=#{user.id}, role=#{user.role})"
        )

      {:error, %Ecto.Changeset{} = cs} ->
        errors =
          cs
          |> Ecto.Changeset.traverse_errors(fn {msg, opts} ->
            Enum.reduce(opts, msg, fn {k, v}, acc ->
              String.replace(acc, "%{#{k}}", to_string(v))
            end)
          end)
          |> Enum.map(fn {field, msgs} -> "#{field}: #{Enum.join(msgs, ", ")}" end)
          |> Enum.join("\n  ")

        Mix.raise("Lỗi tạo superuser:\n  #{errors}")
    end
  end

  defp create(attrs) do
    Repo.transaction(fn ->
      with {:ok, user} <- Accounts.register_user(attrs),
           {:ok, promoted} <-
             user |> User.role_changeset(%{role: :superuser}) |> Repo.update() do
        promoted
      else
        {:error, reason} -> Repo.rollback(reason)
      end
    end)
  end

  defp prompt_required(label) do
    case Mix.shell().prompt("#{label}: ") |> String.trim() do
      "" -> Mix.raise("#{label} không được để trống.")
      v -> v
    end
  end

  defp prompt_password(label) do
    IO.write("#{label}: ")
    echo_off()

    pw =
      try do
        case IO.gets("") do
          :eof -> Mix.raise("Đầu vào không hợp lệ.")
          {:error, reason} -> Mix.raise("Lỗi đọc password: #{inspect(reason)}")
          line -> String.trim_trailing(line, "\n") |> String.trim_trailing("\r")
        end
      after
        echo_on()
        IO.write("\n")
      end

    if pw == "" do
      Mix.raise("Password không được để trống.")
    end

    pw
  end

  defp echo_off, do: System.cmd("stty", ["-echo"], into: "", stderr_to_stdout: true)
  defp echo_on, do: System.cmd("stty", ["echo"], into: "", stderr_to_stdout: true)
end
